import { COOK_SKIP_REASON, type PantryItem, type RecipeQuantity } from '@pantry-pal/shared';
import { describe, expect, it } from 'vitest';

import {
  itemMeasure,
  planLine,
  recipeMeasure,
  servingsOf,
  takeFromItem,
  type UnitInfo,
} from './cook-plan';

const UNITS: ReadonlyMap<string, UnitInfo> = new Map([
  ['g', { kind: 'mass', factor: 1 }],
  ['kg', { kind: 'mass', factor: 1000 }],
  ['ml', { kind: 'volume', factor: 1 }],
  ['l', { kind: 'volume', factor: 1000 }],
  ['pcs', { kind: 'count', factor: 1 }],
]);

const quantity = (value: number | null, unit: string | null): RecipeQuantity => ({
  text: String(value),
  value,
  unit,
});

let nextId = 0;
/** An item with units at the given fills, the first opened when below full. */
function item(
  fills: readonly number[],
  size: { value: number; unit: string } | null = null,
): PantryItem {
  nextId += 1;
  return {
    id: `item-${nextId}`,
    name: `Item ${nextId}`,
    sizeValue: size?.value ?? null,
    sizeUnit: size?.unit ?? null,
    effectiveExpiresAt: null,
    subItems: fills.map((fillPercent, index) => ({
      id: `unit-${nextId}-${index}`,
      fillPercent,
      openedAt: fillPercent < 100 ? '2026-12-01' : null,
      effectiveExpiresAt: null,
      createdAt: `2026-12-0${index + 1}T00:00:00.000Z`,
      status: 'active',
    })),
  } as unknown as PantryItem;
}

describe('recipeMeasure', () => {
  it.each([
    [quantity(500, 'мл'), { kind: 'volume', amount: 500 }],
    [quantity(1.5, 'кг'), { kind: 'mass', amount: 1500 }],
    [quantity(2, 'ст. л.'), { kind: 'volume', amount: 30 }],
    [quantity(1, 'c. à c.'), { kind: 'volume', amount: 5 }],
    [quantity(1, 'склянка'), { kind: 'volume', amount: 250 }],
    [quantity(2, null), { kind: 'count', amount: 2 }],
    [quantity(3, 'шт'), { kind: 'count', amount: 3 }],
    [quantity(2, 'Stk.'), { kind: 'count', amount: 2 }],
  ])('measures %o', (given, measure) => {
    expect(recipeMeasure(given)).toEqual(measure);
  });

  it('leaves out what cannot be measured', () => {
    expect(recipeMeasure(quantity(1, 'щепотка'))).toBeNull();
    expect(recipeMeasure(quantity(2, 'зубчик'))).toBeNull();
    expect(recipeMeasure(quantity(null, null))).toBeNull();
    expect(recipeMeasure(null)).toBeNull();
  });

  it('scales to the servings cooked', () => {
    expect(recipeMeasure(quantity(500, 'g'), 0.5)).toEqual({ kind: 'mass', amount: 250 });
  });
});

describe('servingsOf', () => {
  it.each([
    ['4', 4],
    ['4-6', 4],
    ['2 loaves', 2],
    ['a few', null],
    [null, null],
  ])('reads %s as %s', (text, servings) => {
    expect(servingsOf(text)).toBe(servings);
  });
});

describe('itemMeasure', () => {
  it('reads a size in its kind’s base unit, and counts pieces without one', () => {
    expect(itemMeasure(item([100], { value: 1, unit: 'l' }), UNITS)).toEqual({
      kind: 'volume',
      amount: 1000,
    });
    expect(itemMeasure(item([100]), UNITS)).toEqual({ kind: 'count', amount: 1 });
  });
});

describe('takeFromItem', () => {
  it('takes from the opened unit first, and leaves a whole percent', () => {
    const milk = item([100, 40], { value: 1, unit: 'l' });
    const fills = new Map<string, number>();
    const { changes, short } = takeFromItem(milk, { kind: 'volume', amount: 1000 }, 300, fills);
    // The opened carton (40%) goes first: 400 ml there, so it ends at 10%.
    expect(changes).toEqual([{ subItemId: milk.subItems[1]?.id, fillBefore: 40, fillAfter: 10 }]);
    expect(short).toBe(false);
  });

  it('uses units up and moves on to the next', () => {
    const eggs = item([100, 100, 100]);
    const { changes } = takeFromItem(eggs, { kind: 'count', amount: 1 }, 2, new Map());
    expect(changes.map((change) => change.fillAfter)).toEqual([0, 0]);
  });

  it('lets two lines of one recipe draw on the same unit', () => {
    const milk = item([100], { value: 1, unit: 'l' });
    const fills = new Map<string, number>();
    takeFromItem(milk, { kind: 'volume', amount: 1000 }, 300, fills);
    const second = takeFromItem(milk, { kind: 'volume', amount: 1000 }, 200, fills);
    expect(second.changes).toEqual([
      { subItemId: milk.subItems[0]?.id, fillBefore: 70, fillAfter: 50 },
    ]);
  });

  it('takes everything there is when it is not enough, and says so', () => {
    const flour = item([100], { value: 500, unit: 'g' });
    const { changes, short } = takeFromItem(flour, { kind: 'mass', amount: 500 }, 800, new Map());
    expect(changes.map((change) => change.fillAfter)).toEqual([0]);
    expect(short).toBe(true);
  });
});

/** Milk as a recipe lists it, with `amount`. */
const ingredient = (amount: RecipeQuantity | null, ingredientId: string | null = 'en:milk') => ({
  index: 0,
  name: 'молоко',
  quantity: amount,
  ingredientId,
});

describe('planLine', () => {
  it('works out the units to change and ticks the line', () => {
    const milk = item([100], { value: 1, unit: 'l' });
    const line = planLine(ingredient(quantity(250, 'мл')), 1, [milk], false, UNITS, new Map());
    expect(line).toMatchObject({ itemId: milk.id, skip: null, selected: true, short: false });
    expect(line.changes).toEqual([
      { subItemId: milk.subItems[0]?.id, fillBefore: 100, fillAfter: 75 },
    ]);
  });

  it('scales the amount and the changes to the servings cooked', () => {
    const milk = item([100], { value: 1, unit: 'l' });
    const line = planLine(ingredient(quantity(500, 'мл')), 0.5, [milk], false, UNITS, new Map());
    expect(line.quantity?.value).toBe(250);
    expect(line.changes[0]?.fillAfter).toBe(75);
  });

  it.each([
    [
      'an unknown ingredient',
      ingredient(quantity(1, 'l'), null),
      [],
      false,
      COOK_SKIP_REASON.Unknown,
    ],
    ['nothing at home', ingredient(quantity(1, 'l')), [], false, COOK_SKIP_REASON.NotAtHome],
    ['a staple without an item', ingredient(quantity(1, 'l')), [], true, COOK_SKIP_REASON.Staple],
  ])('takes nothing for %s', (_case, given, candidates, staple, reason) => {
    const line = planLine(given, 1, candidates, staple, UNITS, new Map());
    expect(line).toMatchObject({ skip: reason, selected: false, changes: [] });
  });

  it('takes nothing for an amount it cannot measure, naming the item', () => {
    const salt = item([100], { value: 1, unit: 'kg' });
    const line = planLine(ingredient(quantity(1, 'щепотка')), 1, [salt], false, UNITS, new Map());
    expect(line).toMatchObject({
      itemId: salt.id,
      skip: COOK_SKIP_REASON.NoAmount,
      selected: false,
    });
  });

  it('tells an item without a size apart from one measured another way', () => {
    const flour = item([100]);
    const honey = item([100], { value: 500, unit: 'g' });
    expect(planLine(ingredient(quantity(250, 'г')), 1, [flour], false, UNITS, new Map()).skip).toBe(
      COOK_SKIP_REASON.NoSize,
    );
    expect(
      planLine(ingredient(quantity(1, 'ч. л.')), 1, [honey], false, UNITS, new Map()).skip,
    ).toBe(COOK_SKIP_REASON.OtherMeasure);
  });

  it('prefers the item whose size measures the amount', () => {
    const bare = item([100]);
    const sized = item([100], { value: 1, unit: 'l' });
    const line = planLine(
      ingredient(quantity(100, 'ml')),
      1,
      [bare, sized],
      false,
      UNITS,
      new Map(),
    );
    expect(line.itemId).toBe(sized.id);
  });
});
