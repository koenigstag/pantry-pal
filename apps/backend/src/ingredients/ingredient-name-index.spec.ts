import { describe, expect, it } from 'vitest';

import { buildIndex, matchName } from './ingredient-name-index';

/** A few taxonomy entries, named as `ingredient_names` stores them: folded. */
const names = [
  ['en:milk', 'en', true, 'milk'],
  ['en:milk', 'ru', true, 'молоко'],
  ['en:milk', 'uk', true, 'молоко'],
  ['en:grade-a-milk', 'ru', true, 'молоко класса а'],
  ['en:whole-milk', 'en', true, 'whole milk'],
  ['en:whole-milk', 'ru', true, 'цельное молоко'],
  ['en:ice-cream', 'en', true, 'ice cream'],
  ['en:vanilla', 'en', true, 'vanilla'],
  ['en:tomato', 'en', true, 'tomato'],
  ['en:orange-juice', 'ru', true, 'апельсиновыи сок'],
  ['en:juice', 'ru', true, 'сок'],
  ['en:egg', 'ru', true, 'яицо'],
  ['en:egg', 'uk', true, 'яице'],
  ['en:gouda', 'ru', true, 'гауда'],
  ['en:rice', 'ru', true, 'рис'],
  ['en:riesling', 'ru', true, 'рислинг'],
  ['en:wheat-flour', 'uk', true, 'борошно пшеничне'],
].map(([ingredientId, locale, isPrimary, searchName]) => ({
  ingredientId: ingredientId as string,
  householdId: null,
  locale: locale as string,
  isPrimary: isPrimary as boolean,
  searchName: searchName as string,
}));
/** A household's own ingredient, which only that household's names may match. */
const HOME = '00000000-0000-4000-8000-00000000000a';
const OTHER = '00000000-0000-4000-8000-00000000000b';
const own = [
  {
    ingredientId: 'own-3f9a2c:pelmeni',
    householdId: HOME,
    locale: 'ru',
    isPrimary: true,
    searchName: 'пельмени',
  },
  {
    ingredientId: 'own-3f9a2c:pelmeni',
    householdId: HOME,
    locale: 'en',
    isPrimary: true,
    searchName: 'pelmeni',
  },
  // A household's own name equal to the taxonomy's: each household still finds its own or the taxonomy's.
  {
    ingredientId: 'own-77aa01:house-rice',
    householdId: OTHER,
    locale: 'ru',
    isPrimary: true,
    searchName: 'рис',
  },
];
/** `en:milk` sits above more entries than `en:grade-a-milk`, so it wins a tie. */
const index = buildIndex([...names, ...own], new Map([['en:milk', 12]]));

describe('matchName', () => {
  it.each([
    ['Молоко', 'en:milk'],
    ['Молоко Простоквашино 2,5%', 'en:milk'],
    ['Простоквашино молоко', 'en:milk'],
    ['Whole milk', 'en:whole-milk'],
    ['Vanilla ice cream', 'en:ice-cream'],
    ['Chopped tomatoes', 'en:tomato'],
    ['Сок апельсиновый', 'en:orange-juice'],
    ['Яйца С0', 'en:egg'],
    ['Яйця', 'en:egg'],
    ['Сыр Гауда', 'en:gouda'],
    ['Рис', 'en:rice'],
    ['Борошно пшеничне вищого ґатунку', 'en:wheat-flour'],
  ])('takes "%s" for %s', (name, id) => {
    expect(matchName(index, name)).toBe(id);
  });

  it('answers null where nothing matches whole or by stems', () => {
    expect(matchName(index, 'Ибупрофен 200 мг')).toBeNull();
    expect(matchName(index, 'Шоколадка')).toBeNull();
  });

  it("matches a household's own ingredient for that household only", () => {
    expect(matchName(index, 'Пельмени Сибирские', HOME)).toBe('own-3f9a2c:pelmeni');
    expect(matchName(index, 'Pelmeni', HOME)).toBe('own-3f9a2c:pelmeni');
    expect(matchName(index, 'Пельмени Сибирские', OTHER)).toBeNull();
    expect(matchName(index, 'Пельмени Сибирские')).toBeNull();
  });

  it("never lets one household's own name decide for another", () => {
    expect(matchName(index, 'Рис', HOME)).toBe('en:rice');
    expect(matchName(index, 'Рис')).toBe('en:rice');
    expect(['en:rice', 'own-77aa01:house-rice']).toContain(matchName(index, 'Рис', OTHER));
  });

  it('prefers a whole stored name to one the stems only start', () => {
    // `рис` is a whole name; `рислинг` merely starts with its stem.
    expect(matchName(index, 'рис')).toBe('en:rice');
  });

  it('never takes a short word inside a longer name by its stem alone', () => {
    // `сок` is a whole name, so it counts; a three-letter stem would not.
    expect(matchName(index, 'Сок вишнёвый')).toBe('en:juice');
    expect(matchName(index, 'Рисовые хлебцы')).toBeNull();
  });
});
