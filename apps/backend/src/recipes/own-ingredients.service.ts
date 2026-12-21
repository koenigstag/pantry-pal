import { randomBytes } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CategoriesRepository,
  HouseholdsRepository,
  IngredientsRepository,
  Transactional,
} from '@pantry-pal/db';
import {
  MAX_OWN_INGREDIENTS_PER_HOUSEHOLD,
  OWN_INGREDIENT_ID_PREFIX,
  searchText,
  type Ingredient,
  type RecipeRelinkSummary,
} from '@pantry-pal/shared';
import type { CreateOwnIngredientDto } from '@pantry-pal/shared/dto';

import type { AuthenticatedUser, Membership } from '../common/request-context';
import { IngredientNameIndex } from '../ingredients/ingredient-name-index';
import { RecipesService } from './recipes.service';

/** A household's new ingredient, and what relinking its recipes found. */
export interface OwnIngredientCreated {
  ingredient: Ingredient;
  relinked: RecipeRelinkSummary;
}

const languageOf = (locale: string): string => (locale.split('-')[0] ?? locale).toLowerCase();

/** The readable part of an id: `pelmeni` from "Pelmeni", `sour-cream` from "Sour cream". */
export function ingredientSlug(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return slug === '' ? 'ingredient' : slug;
}

/**
 * A household's own ingredients, for what the taxonomy lacks: pelmeni, a
 * borscht dressing. Only that household sees one — its items can be tagged
 * with it and its own recipes link to it — and it goes with the household.
 * Recommendations never name one, since every household reads them.
 *
 * Added, never edited or deleted yet: items and recipes may name it at once.
 */
@Injectable()
export class OwnIngredientsService {
  constructor(
    private readonly ingredients: IngredientsRepository,
    private readonly categories: CategoriesRepository,
    private readonly households: HouseholdsRepository,
    private readonly names: IngredientNameIndex,
    private readonly recipes: RecipesService,
  ) {}

  /**
   * Adds the ingredient, then relinks the household's own recipes, which may
   * name it: their counts change, so members' lists are told to refetch.
   */
  async create(
    membership: Membership,
    user: AuthenticatedUser,
    dto: CreateOwnIngredientDto,
  ): Promise<OwnIngredientCreated> {
    const ingredient = await this.write(membership, user, dto);
    // Committed by now: item names and recipes match it from the next call.
    this.names.invalidate();
    const relinked = await this.recipes.relinkAll(membership.householdId);
    return { ingredient, relinked };
  }

  /**
   * Under the household's lock, so two adds of one name, or past the limit,
   * cannot both pass the checks.
   */
  @Transactional()
  private async write(
    membership: Membership,
    user: AuthenticatedUser,
    dto: CreateOwnIngredientDto,
  ): Promise<Ingredient> {
    const { householdId } = membership;
    const language = languageOf(user.locale);

    const english = dto.names.find((entry) => entry.language === 'en')?.name;
    if (english === undefined) {
      throw new BadRequestException('Name it in English too (language "en")');
    }
    const own = dto.names.find((entry) => entry.language === language)?.name;
    if (own === undefined) {
      throw new BadRequestException(`Name it in the user's language too (language "${language}")`);
    }

    if (!(await this.households.lock(householdId))) {
      throw new NotFoundException('Household not found');
    }
    const existing = await this.ingredients.findOwnByName(householdId, searchText(english));
    if (existing !== null) {
      throw new ConflictException(`The household has this ingredient already: ${existing}`);
    }
    if ((await this.ingredients.countOwn(householdId)) >= MAX_OWN_INGREDIENTS_PER_HOUSEHOLD) {
      throw new ConflictException(
        `A household adds at most ${MAX_OWN_INGREDIENTS_PER_HOUSEHOLD} ingredients of its own`,
      );
    }

    const parentIds = [...new Set(dto.parentIds)];
    const parents = await this.ingredients.findByIds(parentIds, 'en', [householdId]);
    const missing = parentIds.filter((id) => !parents.some((parent) => parent.id === id));
    if (missing.length > 0) {
      throw new BadRequestException(`Unknown parent ingredient: ${missing.join(', ')}`);
    }

    if (dto.category !== null && (await this.categories.findByCode(dto.category)) === undefined) {
      throw new BadRequestException(`Unknown category: ${dto.category}`);
    }

    const id = `${OWN_INGREDIENT_ID_PREFIX}${randomBytes(3).toString('hex')}:${ingredientSlug(english)}`;
    await this.ingredients.createOwn({
      id,
      householdId,
      name: english,
      category: dto.category,
      names: dto.names.map((entry) => ({ locale: entry.language, name: entry.name })),
      parentIds,
    });
    return { id, name: own, category: dto.category };
  }
}
