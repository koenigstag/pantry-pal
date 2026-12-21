import {
  COUNT_UNIT,
  titleCase,
  type IngredientItemSuggestion,
  type PantryItem,
} from '@pantry-pal/shared';
import { Check, ChevronDown, Home, PackagePlus, ShoppingCart } from 'lucide-react';
import { observer } from 'mobx-react-lite';
import { useEffect, useState, type ReactElement } from 'react';

import { LOCALE } from '../../i18n/locale';
import { messages } from '../../i18n/messages';
import { useNotices, usePantryStore, useRecipes } from '../../stores/StoreContext';
import { Dialog } from '../../ui/Dialog';
import { SheetButton } from '../../ui/SheetButton';

/** An ingredient a recipe lists, as the sheet acts on it. */
export interface SheetIngredient {
  /** As the recipe's list shows it, in the reader's language. */
  name: string;
  ingredientId: string;
}

type Candidates =
  | { state: 'loading' }
  | { state: 'ready'; items: IngredientItemSuggestion[] }
  | { state: 'error' };

const language = (LOCALE.split('-')[0] ?? LOCALE).toLowerCase();

/**
 * What to do about an ingredient a recipe lists as missing:
 *
 * - **I have it**: pick the item on the shelves it is, which tags that item
 *   (so every recipe counts it), or add one to the pantry;
 * - **Buy it**: put it on the shopping list, as the item the household had
 *   before if there was one;
 * - **Always at home**: a staple, which recipes never count as missing.
 */
export const MissingIngredientSheet = observer(function MissingIngredientSheet({
  ingredient,
  onClose,
}: {
  ingredient: SheetIngredient | null;
  onClose: () => void;
}): ReactElement {
  const pantry = usePantryStore();
  const recipes = useRecipes();
  const notices = useNotices();
  const [candidates, setCandidates] = useState<Candidates>({ state: 'loading' });
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const ingredientId = ingredient?.ingredientId ?? null;

  useEffect(() => {
    if (ingredientId === null) return;
    let current = true;
    setCandidates({ state: 'loading' });
    setShowAll(false);
    setCategory(null);
    void (async () => {
      const [result, known] = await Promise.all([
        recipes.candidates(ingredientId),
        recipes.ingredientCategory(ingredientId, language),
      ]);
      if (!current) return;
      setCandidates(result.ok ? { state: 'ready', items: result.value } : { state: 'error' });
      setCategory(known);
    })();
    return () => {
      current = false;
    };
  }, [recipes, ingredientId]);

  const suggested = new Set(
    candidates.state === 'ready' ? candidates.items.map((item) => item.itemId) : [],
  );
  const others = pantry.items
    .filter(
      (item) =>
        item.isEdible && item.ingredientId === null && item.quantity > 0 && !suggested.has(item.id),
    )
    .toSorted((a, b) => a.name.localeCompare(b.name, LOCALE));

  async function run(action: () => Promise<string | null>): Promise<void> {
    setBusy(true);
    const message = await action();
    setBusy(false);
    if (message !== null) notices.info(message);
    onClose();
  }

  // The sheet is kept mounted, closed while no ingredient is chosen, so focus returns to the +.
  if (ingredient === null) {
    return (
      <Dialog variant="sheet" open={false} onClose={onClose} title="">
        {null}
      </Dialog>
    );
  }
  const current = ingredient;

  // Where a new one goes: where the household keeps things of its category, else the fallback.
  const destination = usualLocation(pantry.items, category ?? 'other') ?? fallbackLocation(pantry);
  const space = locationName(pantry, destination);

  async function tag(item: Pick<PantryItem, 'id' | 'name'>, id: string): Promise<string | null> {
    const failure = await pantry.updateItem(item.id, { ingredientId: id });
    return failure ?? messages.recipes.missing.tagged(item.name, current.name);
  }

  async function addToPantry(): Promise<string | null> {
    const locationId = destination;
    if (locationId === null) return messages.recipes.changeFailed;
    // The recipe writes it lowercase, as inside a sentence; an item's name starts with a capital.
    const name = titleCase(current.name);
    const failure = await pantry.addItem({
      name,
      locationId,
      category: category ?? 'other',
      ingredientId: current.ingredientId,
      quantity: 1,
      unit: COUNT_UNIT,
    });
    return failure ?? messages.recipes.missing.itemAdded(name);
  }

  async function buy(): Promise<string | null> {
    const result = await recipes.buy([current]);
    return result.ok
      ? messages.recipes.bought(result.value.added, result.value.listName)
      : result.error;
  }

  async function makeStaple(): Promise<string | null> {
    const failure = await recipes.setStaple(current.ingredientId, true);
    return failure ?? messages.recipes.missing.stapleAdded(current.name);
  }

  return (
    <Dialog
      variant="sheet"
      open
      onClose={onClose}
      title={messages.recipes.missing.title(ingredient.name)}
    >
      <div className="flex flex-col gap-4">
        <section className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 font-semibold">
            <Home aria-hidden="true" className="size-5" />
            {messages.recipes.missing.haveIt}
          </h3>
          <p className="text-sm text-ink-muted">{messages.recipes.missing.haveItHint}</p>
          {candidates.state === 'loading' && (
            <p className="text-sm text-ink-muted">{messages.recipes.missing.searching}</p>
          )}
          {candidates.state === 'ready' && candidates.items.length === 0 && (
            <p className="text-sm text-ink-muted">{messages.recipes.missing.noCandidates}</p>
          )}
          {candidates.state === 'ready' && candidates.items.length > 0 && (
            <ul className="flex flex-col gap-2">
              {candidates.items.map((item) => (
                <li key={item.itemId}>
                  <ItemChoice
                    name={item.name}
                    disabled={busy}
                    onClick={() =>
                      void run(() => tag({ id: item.itemId, name: item.name }, item.ingredientId))
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          {others.length > 0 && (
            <>
              <button
                type="button"
                aria-expanded={showAll}
                onClick={() => setShowAll(!showAll)}
                className="focus-ring flex cursor-pointer items-center gap-1 self-start rounded-lg px-1 text-sm font-medium text-accent"
              >
                {messages.recipes.missing.otherItem}
                <ChevronDown
                  aria-hidden="true"
                  className={`size-4 transition-transform ${showAll ? 'rotate-180' : ''}`}
                />
              </button>
              {showAll && (
                <ul className="flex max-h-60 flex-col gap-2 overflow-y-auto">
                  {others.map((item) => (
                    <li key={item.id}>
                      <ItemChoice
                        name={item.name}
                        disabled={busy}
                        onClick={() => void run(() => tag(item, current.ingredientId))}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <SheetButton
            icon={PackagePlus}
            label={messages.recipes.missing.addItem}
            hint={space === null ? undefined : messages.recipes.missing.addItemHint(space)}
            unavailable={busy}
            onClick={() => void run(addToPantry)}
          />
        </section>

        <SheetButton
          icon={ShoppingCart}
          label={messages.recipes.missing.buy}
          hint={messages.recipes.missing.buyHint}
          unavailable={busy}
          onClick={() => void run(buy)}
        />
        <SheetButton
          icon={Check}
          label={messages.recipes.missing.staple}
          hint={messages.recipes.missing.stapleHint}
          unavailable={busy}
          onClick={() => void run(makeStaple)}
        />
      </div>
    </Dialog>
  );
});

function ItemChoice({
  name,
  disabled,
  onClick,
}: {
  name: string;
  disabled: boolean;
  onClick: () => void;
}): ReactElement {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-2.5 text-start transition-colors hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-60"
    >
      <Check aria-hidden="true" className="size-4 shrink-0 text-success" />
      <span className="min-w-0 break-words">{name}</span>
    </button>
  );
}

/** The storage space most of the household's items of `category` are in, or `null`. */
function usualLocation(items: readonly PantryItem[], category: string): string | null {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.category === category)
      counts.set(item.locationId, (counts.get(item.locationId) ?? 0) + 1);
  }
  return [...counts.entries()].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function fallbackLocation(pantry: ReturnType<typeof usePantryStore>): string | null {
  return (
    (pantry.locations.find((location) => location.isFallback) ?? pantry.locations[0])?.id ?? null
  );
}

function locationName(pantry: ReturnType<typeof usePantryStore>, id: string | null): string | null {
  return pantry.locations.find((location) => location.id === id)?.name ?? null;
}
