import type { Recipe } from '@pantry-pal/shared';
import { CreateOwnRecipeDto, validateDto } from '@pantry-pal/shared/dto';
import { describe, expect, it } from 'vitest';

import { readRecipe, unmatchedNames } from './recipe-view';

/** "Boil @пельмени{500%г} in a #pot{} for ~{7%min}", with a list name its step reads otherwise. */
const recipe = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  householdId: '00000000-0000-4000-8000-000000000001',
  title: 'Пельмени отварные',
  locale: 'ru',
  originalLocale: 'ru',
  imageUrl: null,
  sourceUrl: null,
  servings: '2',
  time: null,
  ingredientCount: 3,
  inStockCount: 1,
  favourite: true,
  createdAt: '2026-12-21T00:00:00.000Z',
  source: '---\ntitle: Пельмени отварные\n---\n…',
  inStock: [true, false, false],
  staple: [false, false, false],
  similar: [false, false, false],
  document: {
    version: 3,
    title: 'Пельмени отварные',
    description: null,
    servings: '2',
    time: null,
    tags: [],
    ingredients: [
      {
        name: 'пельмени',
        alias: null,
        quantity: { text: '500', value: 500, unit: 'г' },
        note: null,
        listed: true,
        ingredientId: 'own-30a3d1:pelmeni',
      },
      {
        name: 'сметана',
        alias: 'сметаной',
        quantity: null,
        note: 'по вкусу',
        listed: true,
        ingredientId: 'en:sour-cream',
      },
      { name: 'кетчуп', alias: null, quantity: null, note: null, listed: true, ingredientId: null },
    ],
    cookware: [{ name: 'кастрюля', quantity: null, note: null, listed: true }],
    timers: [{ name: null, quantity: { text: '7', value: 7, unit: 'min' } }],
    sections: [
      {
        name: null,
        content: [
          {
            type: 'step',
            number: 1,
            items: [
              { type: 'text', value: 'Сварите ' },
              { type: 'ingredient', index: 0 },
              { type: 'text', value: ' в ' },
              { type: 'cookware', index: 0 },
              { type: 'text', value: ' за ' },
              { type: 'timer', index: 0 },
              { type: 'text', value: '.' },
            ],
          },
          { type: 'note', text: 'Не переварите.' },
          {
            type: 'step',
            number: 2,
            items: [
              { type: 'text', value: 'Подавайте со ' },
              { type: 'ingredient', index: 1 },
              { type: 'text', value: '  и ' },
              { type: 'ingredient', index: 2 },
              { type: 'text', value: '.' },
            ],
          },
        ],
      },
    ],
  },
} satisfies Recipe;

describe('readRecipe', () => {
  const read = readRecipe(recipe);

  it('writes each step as a sentence, ingredients as the step reads them', () => {
    expect(read.sections).toEqual([
      {
        steps: ['Сварите пельмени в кастрюля за 7 min.', 'Подавайте со сметаной и кетчуп.'],
      },
    ]);
  });

  it('lists the ingredients with amounts and whether each is at home', () => {
    expect(read.ingredients).toEqual([
      { name: 'пельмени', amount: '500 г', ingredientId: 'own-30a3d1:pelmeni', atHome: true },
      {
        name: 'сметана',
        amount: null,
        note: 'по вкусу',
        ingredientId: 'en:sour-cream',
        atHome: false,
      },
      { name: 'кетчуп', amount: null, ingredientId: null, atHome: false },
    ]);
    expect(read.own).toBe(true);
  });
});

describe('unmatchedNames', () => {
  it('names the listed ingredients nothing matched', () => {
    expect(unmatchedNames(recipe)).toEqual(['кетчуп']);
  });
});

describe('CreateOwnRecipeDto', () => {
  it('takes a text and one of the app languages', () => {
    expect(validateDto(CreateOwnRecipeDto, { source: 'x', language: 'ru' }).ok).toBe(true);
    expect(validateDto(CreateOwnRecipeDto, { source: 'x', language: 'ru-RU' }).ok).toBe(false);
    expect(validateDto(CreateOwnRecipeDto, { source: '', language: 'en' }).ok).toBe(false);
  });
});
