import { describe, expect, it } from 'vitest';

import { parseIngredientLine } from './page-to-cooklang';

/** Ingredient lines as recipe sites write them, in the languages the app reads. */
describe('parseIngredientLine', () => {
  it.each([
    ['500 г картофеля', { name: 'картофеля', amount: '500', unit: 'г', note: null }],
    ['Картофель — 500 г', { name: 'Картофель', amount: '500', unit: 'г', note: null }],
    ['Яйца 3 шт.', { name: 'Яйца', amount: '3', unit: 'шт.', note: null }],
    ['1,5 кг говядины', { name: 'говядины', amount: '1.5', unit: 'кг', note: null }],
    ['½ ч. л. соды', { name: 'соды', amount: '1/2', unit: 'ч. л.', note: null }],
    ['2 cups of flour, sifted', { name: 'flour', amount: '2', unit: 'cups', note: 'sifted' }],
  ])('reads "%s"', (line, expected) => {
    expect(parseIngredientLine(line)).toEqual(expected);
  });

  it('takes words after a dash as an amount without a number', () => {
    expect(parseIngredientLine('Соль — по вкусу')).toEqual({
      name: 'Соль',
      amount: 'по вкусу',
      unit: null,
      note: null,
    });
  });

  it('takes words in brackets as a note', () => {
    expect(parseIngredientLine('Молоко (цельное) — 250 мл')).toEqual({
      name: 'Молоко',
      amount: '250',
      unit: 'мл',
      note: 'цельное',
    });
  });

  it('finds the amount in the brackets when the line has none of its own', () => {
    expect(parseIngredientLine('Мука (6 столовых ложек)')).toEqual({
      name: 'Мука',
      amount: '6',
      unit: 'столовых ложек',
      note: null,
    });
  });

  it('keeps a line that fits no pattern whole, as the name', () => {
    expect(parseIngredientLine('Зелень для подачи')).toEqual({
      name: 'Зелень для подачи',
      amount: null,
      unit: null,
      note: null,
    });
  });
});
