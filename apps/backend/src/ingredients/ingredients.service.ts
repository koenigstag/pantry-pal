import { BadRequestException, Injectable } from '@nestjs/common';
import { HouseholdsRepository, IngredientsRepository } from '@pantry-pal/db';
import { INGREDIENT_SEARCH_LIMIT, type Ingredient, type IngredientMatch } from '@pantry-pal/shared';
import type { IngredientsQueryDto } from '@pantry-pal/shared/dto';

/**
 * Ingredients are global reference data, imported from the Open Food Facts
 * taxonomy (`pnpm --filter @pantry-pal/db db:ingredients`) and never written
 * through the API. Until that import runs, every search comes back empty.
 */
@Injectable()
export class IngredientsService {
  constructor(
    private readonly ingredients: IngredientsRepository,
    private readonly households: HouseholdsRepository,
  ) {}

  /**
   * A search's matches, best first, or the ingredients a lookup names, in
   * `ids`' order: the taxonomy's, and the own ones of every household `userId`
   * belongs to. The route names no household, and the user may see all of
   * theirs; an item can still be tagged only with its own household's.
   */
  async query(
    { q, ids, lang }: IngredientsQueryDto,
    userId: string,
  ): Promise<IngredientMatch[] | Ingredient[]> {
    if ((q === undefined) === (ids === undefined)) {
      throw new BadRequestException('Send either q or ids');
    }
    const households = (await this.households.listForUser(userId)).map((row) => row.id);

    if (q !== undefined) {
      return this.ingredients.search(q, lang, INGREDIENT_SEARCH_LIMIT, households);
    }

    const found = new Map(
      (await this.ingredients.findByIds([...new Set(ids)], lang, households)).map((row) => [
        row.id,
        row,
      ]),
    );
    return [...new Set(ids)].flatMap((id) => found.get(id) ?? []);
  }
}
