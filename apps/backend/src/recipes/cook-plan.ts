import {
  consumeOrder,
  COOK_SKIP_REASON,
  FULL_FILL_PERCENT,
  type CookPlanLine,
  type CookUnitChange,
  type PantryItem,
  type RecipeQuantity,
  type UnitKind,
} from '@pantry-pal/shared';

/*
 * What "Cooked" takes off the shelves: a recipe's amounts measured against
 * the units of the items that hold its ingredients. Pure, so it is tested
 * without a database; `CookingService` feeds it and applies the result.
 */

/** An amount in a kind's base unit: grams, millilitres, or pieces. */
export interface Measure {
  kind: UnitKind;
  amount: number;
}

/**
 * The units recipes write, in the app's languages, by their spelling with
 * spaces and dots taken out and lowercased (`ст. л.` → `стл`): what one is in a
 * base unit. A spoon or a cup is a volume, as cooks measure it; a pinch, a
 * clove or "to taste" is nothing that can be measured, and is left out.
 */
const RECIPE_UNITS: ReadonlyMap<string, Measure> = new Map([
  ...unitSpellings(['g', 'gr', 'г', 'гр', 'грамм', 'грам', 'грамів'], 'mass', 1),
  ...unitSpellings(['kg', 'кг'], 'mass', 1000),
  ...unitSpellings(['ml', 'мл'], 'volume', 1),
  ...unitSpellings(['l', 'л', 'литр', 'літр'], 'volume', 1000),
  ...unitSpellings(['tbsp', 'стл', 'el', 'càs', 'cas', 'cs', 'cda'], 'volume', 15),
  ...unitSpellings(['tsp', 'чл', 'tl', 'càc', 'cac', 'cc', 'cdta'], 'volume', 5),
  ...unitSpellings(
    ['cup', 'cups', 'стакан', 'стакана', 'склянка', 'склянки', 'tasse', 'taza'],
    'volume',
    250,
  ),
  ...unitSpellings(
    ['pcs', 'pc', 'шт', 'stk', 'stück', 'piece', 'pieces', 'pièce', 'pieza'],
    'count',
    1,
  ),
]);

function unitSpellings(
  spellings: readonly string[],
  kind: UnitKind,
  amount: number,
): Array<[string, Measure]> {
  return spellings.map((spelling) => [spelling, { kind, amount }]);
}

const unitKey = (unit: string): string => unit.toLowerCase().replace(/[\s.]/g, '');

/**
 * A recipe's amount in a base unit, or `null` where it is none that can be
 * measured: no number, or a unit such as a pinch. A number with no unit counts
 * pieces: `@eggs{2}`.
 */
export function recipeMeasure(quantity: RecipeQuantity | null, scale = 1): Measure | null {
  if (quantity === null || quantity.value === null || !(quantity.value > 0)) return null;
  const unit =
    quantity.unit === null
      ? { kind: 'count' as const, amount: 1 }
      : RECIPE_UNITS.get(unitKey(quantity.unit));
  if (unit === undefined) return null;
  return { kind: unit.kind, amount: quantity.value * unit.amount * scale };
}

/** A unit of the units table, as a size is written in it. */
export interface UnitInfo {
  kind: UnitKind;
  /** How many of its kind's base unit one is: 1000 for `kg`. */
  factor: number;
}

/**
 * What one unit of an item holds, in a base unit: its size (`1 bottle × 1 l`
 * holds 1000 ml), or one piece for an item without a size, since things are
 * counted.
 */
export function itemMeasure(
  item: Pick<PantryItem, 'sizeValue' | 'sizeUnit'>,
  units: ReadonlyMap<string, UnitInfo>,
): Measure {
  if (item.sizeValue !== null && item.sizeUnit !== null) {
    const unit = units.get(item.sizeUnit);
    if (unit !== undefined && item.sizeValue > 0) {
      return { kind: unit.kind, amount: item.sizeValue * unit.factor };
    }
  }
  return { kind: 'count', amount: 1 };
}

/** The first whole number of `4`, `4-6`, `2 loaves`: how many a recipe serves, or `null`. */
export function servingsOf(text: string | null): number | null {
  const match = text === null ? null : /\d+/.exec(text);
  const value = match === null ? NaN : Number(match[0]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * The changes taking `need` from an item's units, those to go first first:
 * opened ones, then the soonest to expire. `fills` holds what earlier lines of
 * the same recipe left in each unit, and is updated, so two lines drawing on
 * one carton add up. A unit's fill is a whole percent: what would leave less
 * than one percent uses it up, and a change under one percent changes nothing.
 */
export function takeFromItem(
  item: PantryItem,
  perUnit: Measure,
  need: number,
  fills: Map<string, number>,
): { changes: CookUnitChange[]; short: boolean } {
  const changes: CookUnitChange[] = [];
  let remaining = need;

  for (const unit of consumeOrder(item.subItems)) {
    if (remaining <= 0) break;
    const fill = fills.get(unit.id) ?? unit.fillPercent;
    if (fill <= 0) continue;

    const held = (perUnit.amount * fill) / FULL_FILL_PERCENT;
    const taken = Math.min(held, remaining);
    const left = Math.round(((held - taken) / perUnit.amount) * FULL_FILL_PERCENT);
    const fillAfter = left < 1 ? 0 : left;
    remaining -= taken;
    if (fillAfter === fill) continue;

    changes.push({ subItemId: unit.id, fillBefore: fill, fillAfter });
    fills.set(unit.id, fillAfter);
  }
  // A shortfall under a percent of a unit is rounding, not a shortfall.
  return { changes, short: remaining > perUnit.amount / FULL_FILL_PERCENT };
}

/** An item that may stand for an ingredient, best first: the right kind of size, opened, soonest to go. */
export function rankItems(
  items: readonly PantryItem[],
  kind: UnitKind | null,
  units: ReadonlyMap<string, UnitInfo>,
): PantryItem[] {
  return items.toSorted(
    (a, b) =>
      Number(itemMeasure(b, units).kind === kind) - Number(itemMeasure(a, units).kind === kind) ||
      Number(opened(b)) - Number(opened(a)) ||
      compareDates(a.effectiveExpiresAt, b.effectiveExpiresAt) ||
      a.id.localeCompare(b.id),
  );
}

const opened = (item: PantryItem): boolean => item.subItems.some((unit) => unit.openedAt !== null);

function compareDates(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

/** One ingredient of the served text, as `planLine` takes it. */
export interface PlanIngredient {
  index: number;
  name: string;
  quantity: RecipeQuantity | null;
  ingredientId: string | null;
}

/**
 * One line of the preview: the item an ingredient comes from and what leaves
 * its units, or why nothing does.
 *
 * `candidates` are the household's items in stock that are the ingredient or
 * one under it in the taxonomy; `staple` whether the household always has it.
 */
export function planLine(
  ingredient: PlanIngredient,
  scale: number,
  candidates: readonly PantryItem[],
  staple: boolean,
  units: ReadonlyMap<string, UnitInfo>,
  fills: Map<string, number>,
): CookPlanLine {
  const quantity = scaledQuantity(ingredient.quantity, scale);
  const line = (fields: Partial<CookPlanLine>): CookPlanLine => ({
    index: ingredient.index,
    name: ingredient.name,
    quantity,
    itemId: null,
    itemName: null,
    changes: [],
    skip: null,
    selected: false,
    short: false,
    ...fields,
  });

  if (ingredient.ingredientId === null) return line({ skip: COOK_SKIP_REASON.Unknown });
  const need = recipeMeasure(ingredient.quantity, scale);
  const [item] = rankItems(candidates, need?.kind ?? null, units);
  if (item === undefined) {
    return line({ skip: staple ? COOK_SKIP_REASON.Staple : COOK_SKIP_REASON.NotAtHome });
  }

  const from = { itemId: item.id, itemName: item.name };
  if (need === null) return line({ ...from, skip: COOK_SKIP_REASON.NoAmount });
  const perUnit = itemMeasure(item, units);
  if (perUnit.kind !== need.kind) {
    // An item without a size counts pieces: what it lacks is a size, not another measure.
    const sized = item.sizeValue !== null && item.sizeUnit !== null;
    return line({ ...from, skip: sized ? COOK_SKIP_REASON.OtherMeasure : COOK_SKIP_REASON.NoSize });
  }

  const { changes, short } = takeFromItem(item, perUnit, need.amount, fills);
  if (changes.length === 0) return line({ ...from, skip: COOK_SKIP_REASON.Negligible });
  return line({ ...from, changes, short, selected: true });
}

/** The recipe's amount for the servings cooked, as the preview shows it. */
function scaledQuantity(quantity: RecipeQuantity | null, scale: number): RecipeQuantity | null {
  if (quantity === null || quantity.value === null || scale === 1) return quantity;
  const value = Math.round(quantity.value * scale * 100) / 100;
  return { ...quantity, value, text: String(value) };
}
