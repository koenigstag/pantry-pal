import { describe, expect, it } from 'vitest';

import { parseCooklang } from './cooklang';
import { CATALOGUE_DIRECTORY, readCatalogue } from './recipe-catalogue';

/** The languages every catalogue recipe is translated into, beside its English original. */
const TRANSLATIONS = ['de', 'es', 'fr', 'ru', 'uk'];

const listed = (document: ReturnType<typeof parseCooklang>): number =>
  document.ingredients.filter((ingredient) => ingredient.listed).length;

const amounts = (document: ReturnType<typeof parseCooklang>): Array<number | null> =>
  document.ingredients.map((ingredient) => ingredient.quantity?.value ?? null);

describe('the starter catalogue', () => {
  it('holds every recipe in every language, alike in each', async () => {
    const recipes = await readCatalogue(CATALOGUE_DIRECTORY);
    expect(recipes.length).toBeGreaterThanOrEqual(40);

    for (const recipe of recipes) {
      expect(Object.keys(recipe.translations).toSorted(), recipe.slug).toEqual(TRANSLATIONS);
      const original = parseCooklang(recipe.source);
      expect(original.servings, `${recipe.slug}: servings`).not.toBeNull();
      expect(original.time, `${recipe.slug}: time`).not.toBeNull();

      for (const [locale, source] of Object.entries(recipe.translations)) {
        const translation = parseCooklang(source);
        const where = `${recipe.slug}/${locale}`;
        expect(translation.servings, where).toBe(original.servings);
        expect(listed(translation), where).toBe(listed(original));
        expect(amounts(translation), where).toEqual(amounts(original));
      }
    }
  });
});
