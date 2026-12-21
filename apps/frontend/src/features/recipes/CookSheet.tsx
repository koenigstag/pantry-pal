import {
  MAX_COOK_SERVINGS,
  type CookPlanLine,
  type CookPreview,
  type Recipe,
} from '@pantry-pal/shared';
import { Minus, Plus, Utensils } from 'lucide-react';
import { observer } from 'mobx-react-lite';
import { useEffect, useState, type ReactElement } from 'react';

import { formatPercent } from '../../i18n/format';
import { messages } from '../../i18n/messages';
import { usePantryStore, useRecipes } from '../../stores/StoreContext';
import { Dialog } from '../../ui/Dialog';
import { IconButton } from '../../ui/IconButton';
import { quantityText } from './recipeDisplay';

type Loaded =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; preview: CookPreview };

/** A fresh key for one confirmation: kept until it succeeds, so a retry is the same confirmation. */
const newKey = (): string => crypto.randomUUID();

/**
 * "Cooked": what the recipe takes off the shelves, line by line, for the
 * servings cooked. Lines worked out from the recipe's amounts start ticked;
 * Apply takes the ticked ones off, once — the key it sends makes a repeated
 * tap or a retry change nothing twice. `onCooked` hears the cook's id, for undo.
 */
export const CookSheet = observer(function CookSheet({
  recipe,
  open,
  onClose,
  onCooked,
}: {
  recipe: Recipe;
  open: boolean;
  onClose: () => void;
  onCooked: (cookId: string) => void;
}): ReactElement {
  const recipes = useRecipes();
  const [servings, setServings] = useState<number | undefined>(undefined);
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [kept, setKept] = useState<ReadonlySet<number>>(new Set());
  const [key, setKey] = useState(newKey);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // A fresh preview whenever the sheet opens, the servings change, or the shelves did.
  useEffect(() => {
    if (!open) return;
    let current = true;
    setError(null);
    void (async () => {
      const result = await recipes.previewCook(recipe.id, servings);
      if (!current) return;
      if (!result.ok) {
        setLoaded({ state: 'error', message: result.error });
        return;
      }
      setLoaded({ state: 'ready', preview: result.value });
      setKept(
        new Set(result.value.lines.filter((line) => line.selected).map((line) => line.index)),
      );
    })();
    return () => {
      current = false;
    };
  }, [open, recipes, recipe.id, servings, attempt]);

  useEffect(() => {
    if (open) return;
    setServings(undefined);
    setLoaded({ state: 'loading' });
    setKey(newKey());
  }, [open]);

  const preview = loaded.state === 'ready' ? loaded.preview : null;
  const shownServings = preview?.forServings ?? null;
  const takeable = preview?.lines.filter((line) => line.changes.length > 0) ?? [];
  const chosen = takeable.filter((line) => kept.has(line.index));

  function toggle(index: number): void {
    const next = new Set(kept);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setKept(next);
  }

  async function apply(): Promise<void> {
    if (applying || chosen.length === 0) return;
    setApplying(true);
    setError(null);
    const lines = chosen.flatMap((line) =>
      line.itemId === null
        ? []
        : [{ itemId: line.itemId, changes: line.changes.map((change) => ({ ...change })) }],
    );
    const outcome = await recipes.cook(recipe.id, key, lines);
    setApplying(false);
    if (outcome.ok || outcome.applied) {
      setKey(newKey());
      if (outcome.ok) onCooked(outcome.value.id);
      onClose();
      return;
    }
    setError(outcome.error);
    // The shelves changed: work it out again, under a new key, since this one was never used.
    if (outcome.stale) {
      setKey(newKey());
      setAttempt(attempt + 1);
    }
  }

  return (
    <Dialog variant="sheet" open={open} onClose={onClose} title={messages.recipes.cook.title}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-muted">{messages.recipes.cook.intro}</p>

        {shownServings !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium">{messages.recipes.cook.servings}</span>
            <div className="flex items-center gap-2">
              <IconButton
                icon={Minus}
                label={messages.recipes.cook.fewer}
                size="sm"
                disabled={shownServings <= 1 || applying}
                onClick={() => setServings(shownServings - 1)}
              />
              <span className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">
                {shownServings}
              </span>
              <IconButton
                icon={Plus}
                label={messages.recipes.cook.more}
                size="sm"
                disabled={shownServings >= MAX_COOK_SERVINGS || applying}
                onClick={() => setServings(shownServings + 1)}
              />
            </div>
          </div>
        )}

        {loaded.state === 'loading' && (
          <p className="text-sm text-ink-muted">{messages.recipes.cook.loading}</p>
        )}
        {loaded.state === 'error' && <p className="text-sm text-danger">{loaded.message}</p>}
        {preview !== null && (
          <ul className="flex flex-col gap-2">
            {preview.lines.map((line) => (
              <CookLine
                key={line.index}
                line={line}
                checked={kept.has(line.index)}
                disabled={applying || line.changes.length === 0}
                onToggle={() => toggle(line.index)}
              />
            ))}
          </ul>
        )}
        {preview !== null && takeable.length === 0 && (
          <p className="text-sm text-ink-muted">{messages.recipes.cook.nothing}</p>
        )}

        {error !== null && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="button"
          aria-disabled={applying || chosen.length === 0}
          onClick={() => void apply()}
          className="focus-ring flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-on-accent transition-colors hover:bg-accent-hover aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          <Utensils aria-hidden="true" className="size-5" />
          {applying ? messages.recipes.cook.applying : messages.recipes.cook.apply}
        </button>
      </div>
    </Dialog>
  );
});

function CookLine({
  line,
  checked,
  disabled,
  onToggle,
}: {
  line: CookPlanLine;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}): ReactElement {
  const pantry = usePantryStore();
  const amount = quantityText(line.quantity);
  const details = lineDetails(line, pantry);

  return (
    <li>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-4 py-3 transition-colors hover:bg-sunken has-disabled:cursor-default has-disabled:hover:bg-transparent">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
          className="mt-1 size-4 shrink-0 accent-accent disabled:invisible"
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium break-words">
            {line.name}
            {amount !== '' && <span className="font-normal text-ink-muted"> · {amount}</span>}
          </span>
          {details !== '' && <span className="text-sm text-ink-muted">{details}</span>}
        </span>
      </label>
    </li>
  );
}

/** What a line takes: `from “Whole milk”: 75% left`, or why it takes nothing. */
function lineDetails(line: CookPlanLine, pantry: ReturnType<typeof usePantryStore>): string {
  const t = messages.recipes.cook;
  if (line.changes.length === 0) {
    const reason = line.skip === null ? '' : (t.skip[line.skip] ?? '');
    return line.itemName === null || line.skip === 'staple'
      ? reason
      : [t.from(line.itemName), reason].filter(Boolean).join(': ');
  }
  const item = line.itemId === null ? undefined : pantry.itemsById.get(line.itemId);
  const usedUp = line.changes.filter((change) => change.fillAfter === 0).length;
  const partial = line.changes.find((change) => change.fillAfter > 0);
  const parts = [
    usedUp > 0 ? t.usedUp(usedUp, pantry.unitName(item?.unit ?? 'pcs', usedUp)) : null,
    partial === undefined ? null : t.left(formatPercent(partial.fillAfter)),
    line.short ? t.short : null,
  ].filter((part) => part !== null);
  const from = line.itemName === null ? '' : `${t.from(line.itemName)}: `;
  return `${from}${parts.join(', ')}`;
}
