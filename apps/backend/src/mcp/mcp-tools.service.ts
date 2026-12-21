import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
  type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import {
  CategoriesRepository,
  IngredientsRepository,
  UnitsRepository,
  UsersRepository,
} from '@pantry-pal/db';
import {
  INGREDIENT_SEARCH_LIMIT,
  ITEM_STATUS,
  MAX_INGREDIENT_QUERY_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_OWN_INGREDIENT_NAMES,
  MAX_OWN_INGREDIENT_PARENTS,
  MAX_RECIPE_SOURCE_LENGTH,
  MAX_RECIPE_URL_LENGTH,
  OWN_INGREDIENT_ID_PREFIX,
  SUPPORTED_LANGUAGES,
  type PantryItem,
} from '@pantry-pal/shared';
import {
  ApplyAssistantActionsDto,
  CreateOwnIngredientDto,
  CreateOwnRecipeDto,
  ImportRecipeDto,
  validateDto,
} from '@pantry-pal/shared/dto';

import { toAuthenticatedUser } from '../auth/identity.service';
import { ChangesService, type HouseholdSnapshot } from '../changes/changes.service';
import { todayIn } from '../common/today';
import { translateDatabaseError } from '../database/database-errors';
import { HouseholdsService } from '../households/households.service';
import { MembershipService } from '../households/membership.service';
import type { PantryAuthExtra } from '../oauth/oauth-provider';
import { OwnIngredientsService } from '../recipes/own-ingredients.service';
import { RecipeImportError } from '../recipes/page-fetcher';
import { RecipesService } from '../recipes/recipes.service';
import { ACTIONS_SCHEMA } from './action-schema';
import { MCP_INSTRUCTIONS } from './instructions';
import { listedRecipe, readRecipe, unmatchedNames } from './recipe-view';

const householdId = {
  type: 'string',
  format: 'uuid',
  description: 'A household id from list_households.',
};

const TOOLS: Tool[] = [
  {
    name: 'list_households',
    title: 'List households',
    description: "The households the user belongs to, with their ids and the user's role.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_pantry',
    title: 'Read a household',
    description:
      "Everything in one household as it is now: storage spaces; active items with each unit's dates and how much is left, whether each is food or drink and the ingredient it is; shopping lists in use with their entries; and items off the shelf that an entry names. Also today's date where the user is, and the user's language. Read it before apply_changes: every id comes from here.",
    inputSchema: {
      type: 'object',
      properties: { householdId },
      required: ['householdId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_reference',
    title: 'Units and categories',
    description:
      'The unit codes (count units for quantities, any unit for sizes) and category codes items use. The same for every household.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'find_ingredients',
    title: 'Find ingredients',
    description:
      "Searches the ingredients items can name — what a thing is, whatever it is called, so recipes can count it — by any name in any language, best first: the shared ones, and the household's own (marked own). Answers in the user's language. Use an id from here in an update-item change.",
    inputSchema: {
      type: 'object',
      properties: {
        householdId,
        query: {
          type: 'string',
          minLength: 1,
          maxLength: MAX_INGREDIENT_QUERY_LENGTH,
          description: 'A name: "лапша", "mixed vegetables".',
        },
      },
      required: ['householdId', 'query'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'create_ingredient',
    title: 'Add an ingredient of the household',
    description:
      "Adds an ingredient only this household sees, for a thing find_ingredients has nothing fitting for (pelmeni, a borscht dressing). Its items can then be tagged with it through update-item, and the household's own recipes that name it count it; shared recommendations never do. Answers with its id. It cannot be changed or removed afterwards, so search first.",
    inputSchema: {
      type: 'object',
      properties: {
        householdId,
        names: {
          type: 'array',
          minItems: 1,
          maxItems: MAX_OWN_INGREDIENT_NAMES,
          description:
            "Its names: at least one in English (en) and one in the user's language (get_pantry's language). The first in each language is the one shown; any after it are synonyms search and matching also read. Name the thing, not a brand.",
          items: {
            type: 'object',
            properties: {
              language: { type: 'string', enum: [...SUPPORTED_LANGUAGES] },
              name: { type: 'string', minLength: 1, maxLength: MAX_ITEM_NAME_LENGTH },
            },
            required: ['language', 'name'],
            additionalProperties: false,
          },
        },
        parentIds: {
          type: 'array',
          maxItems: MAX_OWN_INGREDIENT_PARENTS,
          items: { type: 'string' },
          description:
            'More general ingredients from find_ingredients it is a kind of (pelmeni under dumplings), so a recipe asking for those counts it; [] when none fits.',
        },
        category: {
          anyOf: [{ type: 'string' }, { type: 'null' }],
          description:
            'A category code from get_reference its items most likely belong in, or null.',
        },
      },
      required: ['householdId', 'names', 'parentIds', 'category'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: 'apply_changes',
    title: 'Change the pantry',
    description:
      'Applies changes to one household — items added, used up, thrown out, opened, moved, or given their ingredient; shopping list entries added, ticked, bought, removed — all or nothing. If any change is refused, none is applied and the answer says why. Nothing is ever deleted.',
    inputSchema: {
      type: 'object',
      properties: { householdId, actions: ACTIONS_SCHEMA },
      required: ['householdId', 'actions'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: 'list_recipes',
    title: 'List recipes',
    description:
      "The recipes the household sees, in the user's language: its own (own) and the shared recommendations, each with how many of its listed ingredients are at home (atHome of ingredients) and whether it is among the household's favourites. For what to cook from what is at home, read the ones with the fewest missing.",
    inputSchema: {
      type: 'object',
      properties: { householdId },
      required: ['householdId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_recipe',
    title: 'Read a recipe',
    description:
      "One recipe in the user's language where it has a translation: its ingredients with amounts and whether each is at home, its steps, and the Cooklang text it was written as.",
    inputSchema: {
      type: 'object',
      properties: { householdId, recipeId: { type: 'string', format: 'uuid' } },
      required: ['householdId', 'recipeId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'add_recipe',
    title: 'Add a recipe of the household',
    description: `Keeps a recipe as the household's own, written as Cooklang text (https://cooklang.org). Its ingredients are matched to the shared ingredients and the household's own; the answer lists the names nothing matched, which create_ingredient can add. How to write it:
- A metadata block first, between --- lines: title (required), and servings, time, description, tags where known.
- One paragraph per step. Each ingredient where it is used: @name{amount%unit}, @name{} without an amount; a name of several words needs the braces. The name is the thing as sold, in the nominative ("пшеничная мука"); when the sentence wants another form, write @пшеничная мука|муку{200%г}.
- Cookware as #pot{}, timers as ~{20%min} with English units (min, h, s).
Write it in one language, the user's unless they ask otherwise, and say which.`,
    inputSchema: {
      type: 'object',
      properties: {
        householdId,
        language: {
          type: 'string',
          enum: [...SUPPORTED_LANGUAGES],
          description: 'The language the text is written in.',
        },
        source: {
          type: 'string',
          minLength: 1,
          maxLength: MAX_RECIPE_SOURCE_LENGTH,
          description: 'The recipe as Cooklang text.',
        },
      },
      required: ['householdId', 'language', 'source'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: 'import_recipe',
    title: 'Import a recipe from a page',
    description:
      "Keeps the recipe a web page marks up (schema.org Recipe, as most recipe sites do) as the household's own, as the app's Add by link does: the server reads the page itself. A page imported before answers with that copy. Some sites refuse the server; write the recipe with add_recipe then, if the user wants it.",
    inputSchema: {
      type: 'object',
      properties: {
        householdId,
        url: { type: 'string', maxLength: MAX_RECIPE_URL_LENGTH, description: 'http or https.' },
      },
      required: ['householdId', 'url'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'delete_recipe',
    title: "Delete a household's recipe",
    description:
      "Deletes one of the household's own recipes for good, with its translations. Only when the user asks for exactly that recipe to go. Shared recommendations cannot be deleted.",
    inputSchema: {
      type: 'object',
      properties: { householdId, recipeId: { type: 'string', format: 'uuid' } },
      required: ['householdId', 'recipeId'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
];

const text = (value: string): CallToolResult => ({ content: [{ type: 'text', text: value }] });
const json = (value: unknown): CallToolResult => text(JSON.stringify(value));
const refused = (message: string): CallToolResult => ({
  content: [{ type: 'text', text: message }],
  isError: true,
});

/**
 * The MCP server an assistant elsewhere talks to, one per request, acting as
 * the user its OAuth token names. Its tools read a household and apply changes
 * to it through `ChangesService`, the same path as the built-in assistant's
 * Apply, so every rule, lock, history entry and broadcast holds, and the
 * user's devices pull the result.
 *
 * Membership is checked on every call, as the REST routes check it: a token
 * names a user, never a household, and losing a household loses its access.
 */
@Injectable()
export class McpToolsService {
  constructor(
    private readonly households: HouseholdsService,
    private readonly membership: MembershipService,
    private readonly changes: ChangesService,
    private readonly users: UsersRepository,
    private readonly units: UnitsRepository,
    private readonly categories: CategoriesRepository,
    private readonly ingredients: IngredientsRepository,
    private readonly ownIngredients: OwnIngredientsService,
    private readonly recipes: RecipesService,
  ) {}

  createServer(): Server {
    const server = new Server(
      { name: 'pantry-pal', title: 'Pantry Pal', version: '1.0.0' },
      { capabilities: { tools: {} }, instructions: MCP_INSTRUCTIONS },
    );

    server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: TOOLS }));
    server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
      const userId = userOf(extra.authInfo);
      const args = request.params.arguments ?? {};
      try {
        return await this.call(request.params.name, userId, args);
      } catch (error) {
        // A refusal the assistant can act on: what was wrong, in the services' words.
        if (error instanceof RecipeImportError) return refused(`${error.message} (${error.code})`);
        const http = error instanceof HttpException ? error : translateDatabaseError(error);
        if (http !== undefined) return refused(messageOf(http));
        throw error;
      }
    });
    return server;
  }

  private async call(
    tool: string,
    userId: string,
    args: Record<string, unknown>,
  ): Promise<CallToolResult> {
    switch (tool) {
      case 'list_households': {
        const households = await this.households.listForUser(userId);
        return json(households.map(({ id, name, role }) => ({ id, name, role })));
      }

      case 'get_pantry': {
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        const user = await this.user(userId);
        const snapshot = await this.changes.snapshot(membership);
        const ids = [
          ...new Set(
            [...snapshot.items, ...snapshot.listedItems].flatMap((item) => item.ingredientId ?? []),
          ),
        ];
        const ingredients = new Map(
          (
            await this.ingredients.findByIds(ids, languageOf(user.locale), [membership.householdId])
          ).map((row) => [row.id, row.name]),
        );
        return json({
          today: todayIn(user.timezone),
          language: languageOf(user.locale),
          ...compact(snapshot, ingredients),
        });
      }

      case 'find_ingredients': {
        const query = stringArg(args, 'query').trim();
        if (query.length > MAX_INGREDIENT_QUERY_LENGTH) {
          throw new HttpException(`query is longer than ${MAX_INGREDIENT_QUERY_LENGTH}`, 400);
        }
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        const user = await this.user(userId);
        const matches = await this.ingredients.search(
          query,
          languageOf(user.locale),
          INGREDIENT_SEARCH_LIMIT,
          [membership.householdId],
        );
        return json(
          matches.map(({ id, name, matchedName }) => ({
            id,
            name,
            // The name it was found by, only when that is not the one shown.
            matchedName: matchedName ?? undefined,
            own: id.startsWith(OWN_INGREDIENT_ID_PREFIX) || undefined,
          })),
        );
      }

      case 'create_ingredient': {
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        const dto = validateDto(CreateOwnIngredientDto, {
          names: args.names,
          parentIds: args.parentIds,
          category: args.category,
        });
        if (!dto.ok) {
          return refused(
            `Nothing was added. ${dto.errors
              .map((error) => `${error.property}: ${error.messages.join('; ')}`)
              .join('\n')}`,
          );
        }
        const { ingredient, relinked } = await this.ownIngredients.create(
          membership,
          await this.user(userId),
          dto.value,
        );
        return json({
          ...ingredient,
          recipeTextsRelinked: relinked.texts,
          next: 'Tag items with it through an update-item change.',
        });
      }

      case 'get_reference': {
        const units = await this.units.list();
        const categories = await this.categories.list();
        return json({
          units: units.map(({ code, label, kind }) => ({ code, label, kind })),
          categories: categories.map(({ code, label }) => ({ code, label })),
        });
      }

      case 'apply_changes': {
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        const dto = validateDto(ApplyAssistantActionsDto, { actions: args.actions });
        if (!dto.ok) {
          return refused(
            `Nothing was changed. ${dto.errors
              .map((error) => `${error.property}: ${error.messages.join('; ')}`)
              .join('\n')}`,
          );
        }
        const result = await this.changes.apply(membership, await this.user(userId), dto.value);
        return text(
          `Applied ${result.applied} change${result.applied === 1 ? '' : 's'}. The user's devices show them now.`,
        );
      }

      case 'list_recipes': {
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        const user = await this.user(userId);
        return json((await this.recipes.list(membership, user.locale)).map(listedRecipe));
      }

      case 'get_recipe': {
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        const user = await this.user(userId);
        return json(
          readRecipe(await this.recipes.get(membership, uuidArg(args, 'recipeId'), user.locale)),
        );
      }

      case 'add_recipe': {
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        const dto = validateDto(CreateOwnRecipeDto, {
          source: args.source,
          language: args.language,
        });
        if (!dto.ok) return refusedDto('Nothing was added.', dto.errors);
        const user = await this.user(userId);
        const recipe = await this.recipes.createOwn(membership, userId, user.locale, dto.value);
        return json({ id: recipe.id, title: recipe.title, unmatched: unmatchedNames(recipe) });
      }

      case 'import_recipe': {
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        const dto = validateDto(ImportRecipeDto, { url: args.url });
        if (!dto.ok) return refusedDto('Nothing was imported.', dto.errors);
        const user = await this.user(userId);
        const recipe = await this.recipes.import(membership, userId, user.locale, dto.value);
        return json({
          id: recipe.id,
          title: recipe.title,
          language: recipe.locale,
          unmatched: unmatchedNames(recipe),
        });
      }

      case 'delete_recipe': {
        const membership = await this.membership.resolve(stringArg(args, 'householdId'), userId);
        await this.recipes.remove(membership, uuidArg(args, 'recipeId'));
        return text('Deleted.');
      }

      default:
        return refused(`Unknown tool: ${tool}`);
    }
  }

  private async user(userId: string) {
    const row = await this.users.findById(userId);
    if (row === undefined) throw new UnauthorizedException('The account no longer exists');
    return toAuthenticatedUser(row);
  }
}

/** Whose token it is; the bearer middleware has verified it before the server runs. */
function userOf(authInfo: AuthInfo | undefined): string {
  const extra = authInfo?.extra as Partial<PantryAuthExtra> | undefined;
  if (typeof extra?.userId !== 'string') throw new UnauthorizedException('No user for this token');
  return extra.userId;
}

/** A uuid argument: anything else is a 400 here rather than Postgres refusing to cast it. */
function uuidArg(args: Record<string, unknown>, name: string): string {
  const value = stringArg(args, name);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new HttpException(`${name} is not an id`, 400);
  }
  return value;
}

/** A DTO's refusal, field by field. */
function refusedDto(
  lead: string,
  errors: ReadonlyArray<{ property: string; messages: readonly string[] }>,
): CallToolResult {
  return refused(
    `${lead} ${errors.map((error) => `${error.property}: ${error.messages.join('; ')}`).join('\n')}`,
  );
}

function stringArg(args: Record<string, unknown>, name: string): string {
  const value = args[name];
  if (typeof value !== 'string' || value === '') {
    throw new HttpException(`${name} is required`, 400);
  }
  return value;
}

function messageOf(error: HttpException): string {
  const body = error.getResponse();
  if (typeof body === 'string') return body;
  const message = (body as { message?: unknown }).message;
  if (Array.isArray(message)) return message.join('\n');
  return typeof message === 'string' ? message : error.message;
}

/** The language of a BCP 47 tag, as ingredient names are stored: `uk-UA` is `uk`. */
const languageOf = (locale: string): string => (locale.split('-')[0] ?? locale).toLowerCase();

/** Ingredient names by id, in the user's language. */
type IngredientNames = ReadonlyMap<string, string>;

/**
 * An item as `get_pantry` lists it, with its units while it is on the shelf,
 * and its ingredient named in the user's language (by its id, should the name
 * be missing).
 */
function listedItem(row: PantryItem, ingredients: IngredientNames) {
  return {
    id: row.id,
    name: row.name,
    locationId: row.locationId,
    category: row.category,
    edible: row.isEdible,
    ingredient:
      row.ingredientId === null
        ? null
        : { id: row.ingredientId, name: ingredients.get(row.ingredientId) ?? row.ingredientId },
    status: row.status,
    quantity: row.quantity,
    unit: row.unit,
    size:
      row.sizeValue === null || row.sizeUnit === null ? null : `${row.sizeValue} ${row.sizeUnit}`,
    ...(row.notes !== null && { notes: row.notes }),
    units:
      row.status === ITEM_STATUS.Active
        ? row.subItems.map((unit) => ({
            id: unit.id,
            expiresAt: unit.expiresAt,
            openedAt: unit.openedAt,
            periodAfterOpeningDays: unit.periodAfterOpeningDays,
            effectiveExpiresAt: unit.effectiveExpiresAt,
            fillPercent: unit.fillPercent,
          }))
        : [],
  };
}

/**
 * The household in the shape an assistant reads best: no timestamps or
 * household ids, units under their item, entries under their list, sizes as one
 * phrase. Items off the shelf appear only when an entry names them.
 */
function compact(snapshot: HouseholdSnapshot, ingredients: IngredientNames) {
  const onShelf = new Set(snapshot.items.map((item) => item.id));
  const listed = (row: PantryItem) => listedItem(row, ingredients);

  return {
    storageSpaces: snapshot.locations.map(({ id, name, isFallback }) => ({ id, name, isFallback })),
    items: [
      ...snapshot.items.map(listed),
      ...snapshot.listedItems.filter((row) => !onShelf.has(row.id)).map(listed),
    ],
    shoppingLists: snapshot.lists.map((list) => ({
      id: list.id,
      name: list.name,
      entries: snapshot.entries
        .filter((entry) => entry.listId === list.id)
        .map((entry) => ({
          id: entry.id,
          itemId: entry.itemId,
          quantity: entry.quantity,
          checked: entry.checkedAt !== null,
        })),
    })),
  };
}
