import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IngredientsRepository,
  ItemsRepository,
  LocationsRepository,
  RecipesRepository,
  ShoppingListEntriesRepository,
  ShoppingListsRepository,
  SubItemsRepository,
  Transactional,
  UnitsRepository,
} from '@pantry-pal/db';
import {
  ASSISTANT_ACTION,
  COOK_ERROR,
  COUNT_UNIT,
  DEFAULT_CATEGORY,
  FULL_FILL_PERCENT,
  ITEM_STATUS,
  RECIPE_CANDIDATE_LIMIT,
  titleCase,
  type AssistantAction,
  type CookErrorCode,
  type CookPreview,
  type CookResult,
  type CookUndoResult,
  type Ingredient,
  type IngredientItemSuggestion,
  type RecipeCookChange,
  type RecipeCookUnitState,
  type RecipeShoppingResult,
} from '@pantry-pal/shared';
import type {
  ApplyAssistantActionsDto,
  CookRecipeDto,
  RecipeShoppingDto,
  UpdateSubItemDto,
} from '@pantry-pal/shared/dto';

import { ChangesService } from '../changes/changes.service';
import type { AuthenticatedUser, Membership } from '../common/request-context';
import { todayIn } from '../common/today';
import { IngredientNameIndex } from '../ingredients/ingredient-name-index';
import { ItemsService } from '../items/items.service';
import { ChangeFeed } from '../realtime/change-feed';
import { planLine, servingsOf, type UnitInfo } from './cook-plan';
import { RecipesService } from './recipes.service';

/** A 409 whose `code` says why, as the client words it. */
function cookConflict(code: CookErrorCode, message: string): ConflictException {
  return new ConflictException({
    statusCode: HttpStatus.CONFLICT,
    error: 'Conflict',
    message,
    code,
  });
}

/** The language of a locale tag: `uk` for `uk-UA`. */
const languageOf = (locale: string): string => (locale.split('-')[0] ?? locale).toLowerCase();

/**
 * Cooking from a recipe, beside the recipes themselves:
 *
 * - **Staples**, what a household always counts as at home (salt, pepper, oil),
 *   so recipes never list them as missing.
 * - **"I have this"**: the untagged items a household may mean by an ingredient
 *   a recipe lists as missing, so tagging one fixes every recipe at once.
 * - **"Buy"**: missing ingredients onto a shopping list, through the same
 *   action the assistants use, reusing an item the household had before.
 * - **"Cooked"**: a recipe's amounts taken off the units that hold them,
 *   previewed first and applied once per confirmation, then undoable.
 *
 * Every write goes through the items and shopping list services, so history,
 * locks and broadcasts hold, and the offline mirror pulls the result.
 */
@Injectable()
export class CookingService {
  constructor(
    private readonly recipesRepository: RecipesRepository,
    private readonly ingredients: IngredientsRepository,
    private readonly items: ItemsRepository,
    private readonly subItems: SubItemsRepository,
    private readonly units: UnitsRepository,
    private readonly locations: LocationsRepository,
    private readonly lists: ShoppingListsRepository,
    private readonly entries: ShoppingListEntriesRepository,
    private readonly itemsService: ItemsService,
    private readonly changes: ChangesService,
    private readonly recipes: RecipesService,
    private readonly names: IngredientNameIndex,
    private readonly feed: ChangeFeed,
  ) {}

  // ── Staples ────────────────────────────────────────────────────────────────

  /** What the household always has, in the order it said so, named in `locale`'s language. */
  async listStaples(membership: Membership, locale: string): Promise<Ingredient[]> {
    const ids = await this.recipesRepository.listStaples(membership.householdId);
    const found = new Map(
      (await this.ingredients.findByIds(ids, languageOf(locale), [membership.householdId])).map(
        (row) => [row.id, row],
      ),
    );
    return ids.flatMap((id) => found.get(id) ?? []);
  }

  async setStaple(membership: Membership, ingredientId: string, staple: boolean): Promise<void> {
    if (staple && !(await this.ingredients.exists(ingredientId, [membership.householdId]))) {
      throw new NotFoundException('Ingredient not found');
    }
    const changed = staple
      ? await this.recipesRepository.addStaple(membership.householdId, ingredientId)
      : await this.recipesRepository.removeStaple(membership.householdId, ingredientId);
    // Recipes count staples as at home: every member's list is out of date.
    if (changed)
      this.feed.publish({ type: 'recipes.changed', householdId: membership.householdId });
  }

  // ── "I have this" ──────────────────────────────────────────────────────────

  /**
   * Items on the shelves without an ingredient that may be `ingredientId`:
   * first those whose name says they are it or one under it (gouda for
   * cheese), to be tagged with that; then those whose name shares a word with
   * it, to be tagged with it.
   */
  async candidates(
    membership: Membership,
    ingredientId: string,
  ): Promise<IngredientItemSuggestion[]> {
    const under = (
      await this.ingredients.descendantsOf([ingredientId], [membership.householdId])
    ).get(ingredientId);
    if (under === undefined) throw new NotFoundException('Ingredient not found');

    const untagged = (await this.items.listActive(membership.householdId)).filter(
      (row) => row.ingredientId === null && row.isEdible && row.quantity > 0,
    );
    const ranked = await Promise.all(
      untagged.map(async (row) => {
        const own = await this.names.matchItemName(row.name, membership.householdId);
        if (own !== null && under.has(own)) {
          return { rank: 0, suggestion: { itemId: row.id, name: row.name, ingredientId: own } };
        }
        if (await this.names.sharesWord(row.name, ingredientId)) {
          return { rank: 1, suggestion: { itemId: row.id, name: row.name, ingredientId } };
        }
        return null;
      }),
    );
    return ranked
      .filter((entry) => entry !== null)
      .toSorted((a, b) => a.rank - b.rank || a.suggestion.name.localeCompare(b.suggestion.name))
      .slice(0, RECIPE_CANDIDATE_LIMIT)
      .map((entry) => entry.suggestion);
  }

  // ── "Buy" ──────────────────────────────────────────────────────────────────

  /**
   * Puts missing ingredients on a shopping list — `listId`, else the first in
   * use. Each goes on as the item the household had for it last, whatever
   * became of it; one it never had is made as a thing to buy, named in the
   * reader's language, filed where its category's items mostly live. Things on
   * the list already stay as they are.
   */
  @Transactional()
  async buy(
    membership: Membership,
    user: AuthenticatedUser,
    dto: RecipeShoppingDto,
  ): Promise<RecipeShoppingResult> {
    const { householdId } = membership;
    const lists = (await this.lists.list(householdId)).filter((list) => list.archivedAt === null);
    const list =
      dto.listId === undefined ? lists[0] : lists.find((candidate) => candidate.id === dto.listId);
    if (list === undefined) {
      throw dto.listId === undefined
        ? new ConflictException('The household has no shopping list in use')
        : new NotFoundException('Shopping list not found');
    }

    const wanted = [...new Map(dto.items.map((item) => [item.ingredientId, item])).values()];
    const ids = wanted.map((item) => item.ingredientId);
    const [under, above, info, ownNames, rows, locations, entries] = await Promise.all([
      this.ingredients.descendantsOf(ids, [householdId]),
      this.ingredients.ancestorsOf(ids),
      this.ingredients.findByIds(ids, 'en', [householdId]),
      this.ingredients.primaryNames(ids, languageOf(user.locale)),
      this.items.list(householdId),
      this.locations.list(householdId),
      this.entries.listForHousehold(householdId),
    ]);
    const categories = new Map(info.map((row) => [row.id, row.category]));
    const fallback = locations.find((location) => location.isFallback) ?? locations[0];
    if (fallback === undefined) throw new Error('A household always has a fallback location');
    const onList = new Set(
      entries.filter((entry) => entry.listId === list.id).map((entry) => entry.itemId),
    );

    const actions: AssistantAction[] = [];
    let added = 0;
    for (const item of wanted) {
      const kinds = under.get(item.ingredientId);
      if (kinds === undefined)
        throw new NotFoundException(`Ingredient not found: ${item.ingredientId}`);

      // The item the household had for it last; failing one, a more general one ("flour").
      const had =
        latest(itemsOf(rows, kinds)) ?? latest(itemsOf(rows, above.get(item.ingredientId)));
      if (had !== undefined) {
        if (onList.has(had.id)) continue;
        onList.add(had.id);
        actions.push({
          type: ASSISTANT_ACTION.AddToList,
          quote: '',
          listId: list.id,
          itemId: had.id,
          newItem: null,
          quantity: 1,
        });
      } else {
        const category = categories.get(item.ingredientId) ?? DEFAULT_CATEGORY;
        actions.push({
          type: ASSISTANT_ACTION.AddToList,
          quote: '',
          listId: list.id,
          itemId: null,
          newItem: {
            // Ingredient names are lowercase, as they read inside a sentence; an item's name
            // starts with a capital, as people type them.
            name: titleCase(ownNames.get(item.ingredientId) ?? item.name),
            category,
            unit: COUNT_UNIT,
            locationId: usualLocation(rows, category) ?? fallback.id,
            ingredientId: item.ingredientId,
          },
          quantity: 1,
        });
      }
      added += 1;
    }

    if (actions.length > 0) {
      await this.changes.apply(membership, user, {
        actions,
      } as unknown as ApplyAssistantActionsDto);
    }
    return { listId: list.id, listName: list.name, added };
  }

  // ── "Cooked" ───────────────────────────────────────────────────────────────

  /**
   * What cooking the recipe would take off the shelves, for `servings` (the
   * recipe's own when omitted), ingredient by ingredient, in the reader's
   * language. Writes nothing.
   */
  async preview(
    membership: Membership,
    recipeId: string,
    locale: string,
    servings: number | undefined,
  ): Promise<CookPreview> {
    const recipe = await this.recipes.get(membership, recipeId, locale);
    const base = servingsOf(recipe.document.servings);
    const forServings = servings ?? base;
    const scale = base !== null && forServings !== null ? forServings / base : 1;

    const listed = recipe.document.ingredients
      .map((ingredient, index) => ({ ingredient, index }))
      .filter(({ ingredient }) => ingredient.listed);
    const ids = [...new Set(listed.flatMap(({ ingredient }) => ingredient.ingredientId ?? []))];
    const [under, above, onShelves, units] = await Promise.all([
      this.ingredients.descendantsOf(ids, [membership.householdId]),
      this.ingredients.ancestorsOf(ids),
      this.itemsService.list(membership, {}),
      this.unitTable(),
    ]);
    const inStock = onShelves.filter((item) => item.ingredientId !== null && item.quantity > 0);

    const fills = new Map<string, number>();
    const lines = listed.map(({ ingredient, index }) => {
      const id = ingredient.ingredientId ?? null;
      // The ingredient or one under it; failing those, something more general ("flour").
      const precise = id === null ? [] : itemsOf(inStock, under.get(id));
      const candidates =
        precise.length > 0 || id === null ? precise : itemsOf(inStock, above.get(id));
      return planLine(
        {
          index,
          name: ingredient.name,
          quantity: ingredient.quantity,
          ingredientId: ingredient.ingredientId ?? null,
        },
        scale,
        candidates,
        recipe.staple[index] === true,
        units,
        fills,
      );
    });
    return { recipeId, servings: base, forServings, lines };
  }

  /**
   * Takes what the user kept from the preview off the shelves, all or nothing,
   * once per `key`: a repeated confirmation is refused as `already-applied`
   * and changes nothing. Each unit must still hold what the preview saw, or
   * the whole cook is refused as `stale`, for the client to preview again.
   */
  @Transactional()
  async cook(
    membership: Membership,
    user: AuthenticatedUser,
    recipeId: string,
    dto: CookRecipeDto,
  ): Promise<CookResult> {
    const { householdId } = membership;
    if ((await this.recipesRepository.findForHousehold(householdId, recipeId)) === undefined) {
      throw new NotFoundException('Recipe not found');
    }
    if ((await this.recipesRepository.lockCook(householdId, dto.key)) !== undefined) {
      throw cookConflict(COOK_ERROR.AlreadyApplied, 'This was cooked already');
    }

    const today = todayIn(user.timezone);
    const recorded: RecipeCookChange[] = [];
    // Line after line: two lines may draw on one unit, the second from what the first left.
    for (const line of dto.lines) {
      // oxlint-disable-next-line no-await-in-loop
      const item = await this.itemsService.get(membership, line.itemId);
      const update: Array<{ id: string; patch: UpdateSubItemDto }> = [];
      for (const change of line.changes) {
        const unit = item.subItems.find((candidate) => candidate.id === change.subItemId);
        if (unit === undefined || unit.fillPercent !== change.fillBefore) {
          throw cookConflict(COOK_ERROR.Stale, 'The shelves changed since the preview');
        }
        if (change.fillAfter >= change.fillBefore) {
          throw new BadRequestException('A unit can only lose what cooking takes');
        }
        const before: RecipeCookUnitState = {
          status: unit.status,
          fillPercent: unit.fillPercent,
          openedAt: unit.openedAt,
        };
        const after: RecipeCookUnitState =
          change.fillAfter === 0
            ? { ...before, status: ITEM_STATUS.Consumed }
            : { ...before, fillPercent: change.fillAfter, openedAt: unit.openedAt ?? today };
        update.push({ id: unit.id, patch: patchTo(before, after) });
        recorded.push({ itemId: item.id, subItemId: unit.id, before, after });
      }
      // oxlint-disable-next-line no-await-in-loop
      await this.itemsService.changeSubItems(membership, item.id, { update });
    }

    const fresh = await this.recipesRepository.recordCook({
      id: dto.key,
      householdId,
      recipeId,
      userId: user.id,
      changes: recorded,
    });
    // Two confirmations at once: the second rolls back here.
    if (!fresh) throw cookConflict(COOK_ERROR.AlreadyApplied, 'This was cooked already');
    return { id: dto.key, units: recorded.length };
  }

  /**
   * Puts back what a cook took: each unit as it was before, if it is still as
   * the cook left it. A unit changed since — used, thrown out, refilled — stays
   * as it is now, and is counted as skipped.
   */
  @Transactional()
  async undo(membership: Membership, cookId: string): Promise<CookUndoResult> {
    const { householdId } = membership;
    const cook = await this.recipesRepository.lockCook(householdId, cookId);
    if (cook === undefined) throw new NotFoundException('Cook not found');
    if (cook.undoneAt !== null) throw cookConflict(COOK_ERROR.AlreadyUndone, 'Undone already');

    const byItem = new Map<string, Array<{ id: string; patch: UpdateSubItemDto }>>();
    let skipped = 0;
    for (const change of cook.changes) {
      // oxlint-disable-next-line no-await-in-loop
      const unit = await this.subItems.find(householdId, change.itemId, change.subItemId);
      const now =
        unit === undefined
          ? undefined
          : { status: unit.status, fillPercent: unit.fillPercent, openedAt: unit.openedAt };
      if (now === undefined || !sameState(now, change.after)) {
        skipped += 1;
        continue;
      }
      const list = byItem.get(change.itemId) ?? [];
      list.push({ id: change.subItemId, patch: patchTo(change.after, change.before) });
      byItem.set(change.itemId, list);
    }

    let restored = 0;
    for (const [itemId, update] of byItem) {
      // oxlint-disable-next-line no-await-in-loop
      await this.itemsService.changeSubItems(membership, itemId, { update });
      restored += update.length;
    }
    await this.recipesRepository.markCookUndone(cook.id);
    return { restored, skipped };
  }

  private async unitTable(): Promise<Map<string, UnitInfo>> {
    return new Map(
      (await this.units.list()).map((unit) => [
        unit.code,
        { kind: unit.kind, factor: unit.factor },
      ]),
    );
  }
}

/** The items tagged with one of `kinds`. */
function itemsOf<T extends { ingredientId: string | null }>(
  items: readonly T[],
  kinds: ReadonlySet<string> | undefined,
): T[] {
  if (kinds === undefined) return [];
  return items.filter((item) => item.ingredientId !== null && kinds.has(item.ingredientId));
}

/** The latest changed of `rows`. */
function latest<T extends { updatedAt: Date }>(rows: readonly T[]): T | undefined {
  return rows.toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];
}

/** The location most of the household's items of `category` are in, or `null`. */
function usualLocation(
  rows: ReadonlyArray<{ category: string; locationId: string; status: string }>,
  category: string,
): string | null {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.category === category && row.status === ITEM_STATUS.Active) {
      counts.set(row.locationId, (counts.get(row.locationId) ?? 0) + 1);
    }
  }
  return [...counts.entries()].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** The fields to write to take a unit from one state to the other. */
function patchTo(from: RecipeCookUnitState, to: RecipeCookUnitState): UpdateSubItemDto {
  const patch: UpdateSubItemDto = {};
  if (to.status !== from.status) patch.status = to.status;
  if (to.openedAt !== from.openedAt) patch.openedAt = to.openedAt;
  // A unit put back unopened is full again on its own: clearing `openedAt` refills it.
  if (
    to.fillPercent !== from.fillPercent &&
    !(to.openedAt === null && to.fillPercent === FULL_FILL_PERCENT)
  ) {
    patch.fillPercent = to.fillPercent;
  }
  return patch;
}

function sameState(a: RecipeCookUnitState, b: RecipeCookUnitState): boolean {
  return a.status === b.status && a.fillPercent === b.fillPercent && a.openedAt === b.openedAt;
}
