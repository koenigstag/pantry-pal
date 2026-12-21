import { describe, expect, it } from 'vitest';

import { ingredientNameQuery } from './ingredient-linker';

/**
 * The stems narrow the database's search to names whose words start with them,
 * so a recipe's inflected form must give the same stems as the dictionary form
 * stored in `ingredient_names`.
 */
describe('ingredientNameQuery', () => {
  it.each([
    ['ru', 'сливочным маслом', 'сливочное масло'],
    ['ru', 'сливочном масле', 'сливочное масло'],
    ['ru', 'пшеничную муку', 'пшеничная мука'],
    ['ru', 'яйца', 'яйцо'],
    ['ru', 'говядины', 'говядина'],
    ['uk', 'вершковому маслі', 'вершкове масло'],
    ['uk', 'яйця', 'яйце'],
    ['en', 'eggs', 'egg'],
    ['en', 'tomatoes', 'tomato'],
  ])('in %s, "%s" stems as "%s" does', (language, inflected, stored) => {
    const query = ingredientNameQuery(inflected, language);
    expect(query.stems).not.toEqual([]);
    expect(query.stems).toEqual(ingredientNameQuery(stored, language).stems);
  });

  it('folds the name as the stored names are folded', () => {
    expect(ingredientNameQuery('Сливочное Масло', 'ru').folded).toBe('сливочное масло');
  });

  it('drops what describes an amount rather than the thing', () => {
    expect(ingredientNameQuery('Молоко 3,2%', 'ru')).toEqual({
      folded: 'молоко',
      stems: ['молок'],
    });
  });

  it('never cuts a word below three letters', () => {
    expect(ingredientNameQuery('лук', 'ru').stems).toEqual(['лук']);
    expect(ingredientNameQuery('rice', 'en').stems).toEqual(['rice']);
  });

  it('uses the Latin endings for languages other than Russian and Ukrainian', () => {
    // A Slavic ending on a French word is not cut: `oignons` loses its plural only.
    expect(ingredientNameQuery('oignons', 'fr').stems).toEqual(['oignon']);
  });
});
