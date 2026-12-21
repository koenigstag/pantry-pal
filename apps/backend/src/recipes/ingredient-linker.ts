import { Injectable } from '@nestjs/common';
import { IngredientsRepository } from '@pantry-pal/db';
import type { RecipeDocument } from '@pantry-pal/shared';

import { IngredientNameIndex } from '../ingredients/ingredient-name-index';
import { nameWords, queryOfWords } from '../ingredients/ingredient-words';

/**
 * Matches a recipe's ingredients to the ingredients table (`ingredientId`), so
 * a household's stock can be compared with them. Run whenever a text is
 * parsed — imported, written by the admin API, or relinked — never on read.
 */
@Injectable()
export class IngredientLinker {
  constructor(
    private readonly ingredients: IngredientsRepository,
    private readonly names: IngredientNameIndex,
  ) {}

  /**
   * The document with every ingredient's `ingredientId` set, matched in
   * `locale`'s language: among the taxonomy's ingredients, and for a
   * household's own recipe (`householdId`) among that household's own too.
   */
  async link(
    document: RecipeDocument,
    locale: string,
    householdId: string | null,
  ): Promise<RecipeDocument> {
    const language = (locale.split('-')[0] ?? locale).toLowerCase();
    const names = [...new Set(document.ingredients.map((ingredient) => ingredient.name))];
    const ids = await Promise.all(names.map((name) => this.resolve(name, language, householdId)));
    const byName = new Map(names.map((name, index) => [name, ids[index] ?? null]));

    return {
      ...document,
      ingredients: document.ingredients.map((ingredient) => ({
        ...ingredient,
        ingredientId: byName.get(ingredient.name) ?? null,
      })),
    };
  }

  /**
   * The whole name first; failing that, the name without its first word, and
   * so on, since recipes qualify what the taxonomy names plainly: `свежая
   * спаржа` is asparagus, `сухой вермут` vermouth. Never a single word shorter
   * than four letters on its own, which would match too much.
   */
  private async resolve(
    name: string,
    language: string,
    householdId: string | null,
  ): Promise<string | null> {
    const words = nameWords(name);
    for (let start = 0; start < words.length; start += 1) {
      const rest = words.slice(start);
      if (start > 0 && rest.length === 1 && (rest[0]?.length ?? 0) < 4) break;
      // Each try only if the one before found nothing: whole or by stems from the
      // names held in memory, then the database, which also finds names alike.
      // oxlint-disable-next-line no-await-in-loop
      const id = await this.resolveWords(rest, language, householdId);
      if (id !== null) return id;
    }
    return null;
  }

  private async resolveWords(
    words: readonly string[],
    language: string,
    householdId: string | null,
  ): Promise<string | null> {
    return (
      (await this.names.matchRecipeWords(words, language, householdId)) ??
      this.ingredients.resolveName(
        queryOfWords(words, language),
        language,
        householdId === null ? [] : [householdId],
      )
    );
  }
}
