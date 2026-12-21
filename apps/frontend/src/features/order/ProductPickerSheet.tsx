import { MAX_STORE_QUERY_LENGTH, type StoreProduct } from '@pantry-pal/shared';
import { Package, Search } from 'lucide-react';
import { useEffect, useState, type ReactElement } from 'react';

import { formatMoney } from '../../i18n/format';
import { messages } from '../../i18n/messages';
import { usePantryStore } from '../../stores/StoreContext';
import { cn } from '../../ui/cn';
import { Dialog } from '../../ui/Dialog';
import { FIELD_CONTROL } from '../../ui/Field';
import { CancelButton } from '../storage/ItemSheets';
import { suggestionsFor, type OrderFormLine } from './orderForm';

/** How long typing must pause before the store is searched: one request per word, not per letter. */
const SEARCH_DELAY_MS = 400;
/** Shorter text finds too much to be worth a request. */
const MIN_QUERY_LENGTH = 2;

interface ProductPickerSheetProps {
  /** The line a product is being picked for; `null` keeps the sheet closed. */
  line: OrderFormLine | null;
  provider: string;
  onPick: (product: StoreProduct) => void;
  onClose: () => void;
}

/**
 * Picks a product of the store for one line of the order form: the suggestion
 * and the other hits first, then whatever the user searches the store for.
 * Out-of-stock products are shown, so the user knows the store has them, but
 * cannot be picked.
 */
export function ProductPickerSheet({
  line,
  provider,
  onPick,
  onClose,
}: ProductPickerSheetProps): ReactElement {
  return (
    <Dialog
      variant="sheet"
      open={line !== null}
      onClose={onClose}
      title={line === null ? '' : messages.order.pickerTitle(line.draft.itemName)}
    >
      {line !== null && (
        <Picker
          key={line.draft.entryId}
          line={line}
          provider={provider}
          onPick={onPick}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}

type Results =
  | { kind: 'suggested' }
  | { kind: 'searching' }
  | { kind: 'found'; products: readonly StoreProduct[] }
  | { kind: 'failed'; error: string };

function Picker({
  line,
  provider,
  onPick,
  onClose,
}: {
  line: OrderFormLine;
  provider: string;
  onPick: (product: StoreProduct) => void;
  onClose: () => void;
}): ReactElement {
  const pantry = usePantryStore();
  const [query, setQuery] = useState(line.draft.itemName);
  // The suggestions show until the user types: the item's name was searched already.
  const [typed, setTyped] = useState(false);
  const [answer, setAnswer] = useState<{ query: string; results: Results } | null>(null);
  const t = messages.order;

  const text = query.trim();
  const wantsSearch = typed && text.length >= MIN_QUERY_LENGTH;

  // Searches once typing pauses; an answer to an older query is dropped.
  useEffect(() => {
    if (!wantsSearch) return undefined;
    let cancelled = false;

    async function search(): Promise<void> {
      const result = await pantry.searchStore(provider, text);
      if (cancelled) return;
      setAnswer({
        query: text,
        results: result.ok
          ? { kind: 'found', products: result.value }
          : { kind: 'failed', error: result.error },
      });
    }

    const timer = window.setTimeout(() => void search(), SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [wantsSearch, text, provider, pantry]);

  let results: Results = { kind: 'suggested' };
  if (wantsSearch) {
    results = answer?.query === text ? answer.results : { kind: 'searching' };
  }

  const products = results.kind === 'found' ? results.products : suggestionsFor(line);

  return (
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">{t.search}</span>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
        />
        <input
          type="search"
          value={query}
          maxLength={MAX_STORE_QUERY_LENGTH}
          autoComplete="off"
          enterKeyHint="search"
          placeholder={t.search}
          onChange={(event) => {
            setTyped(true);
            setQuery(event.target.value);
          }}
          className={cn(FIELD_CONTROL, 'ps-9')}
        />
      </label>

      <p aria-live="polite" className="sr-only">
        {results.kind === 'searching' ? t.searching : ''}
      </p>
      {results.kind === 'failed' && (
        <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
          {results.error}
        </p>
      )}
      {results.kind === 'searching' && <p className="text-sm text-ink-muted">{t.searching}</p>}
      {results.kind !== 'searching' && products.length === 0 && (
        <p className="text-sm text-ink-muted">{t.noResults}</p>
      )}

      {results.kind !== 'searching' && products.length > 0 && (
        <ul className="flex flex-col gap-2">
          {products.map((product) => (
            <li key={product.id}>
              <ProductChoice
                product={product}
                chosen={product.id === line.product?.id}
                onPick={() => onPick(product)}
              />
            </li>
          ))}
        </ul>
      )}

      <CancelButton onClick={onClose} />
    </div>
  );
}

function ProductChoice({
  product,
  chosen,
  onPick,
}: {
  product: StoreProduct;
  chosen: boolean;
  onPick: () => void;
}): ReactElement {
  const t = messages.order;
  const details = [product.brand, product.packageSize].filter((part) => part !== null).join(' · ');

  return (
    <button
      type="button"
      aria-disabled={!product.available || undefined}
      aria-current={chosen || undefined}
      onClick={product.available ? onPick : undefined}
      className={cn(
        'focus-ring flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition-colors',
        chosen ? 'border-accent bg-accent-soft' : 'border-line',
        product.available ? 'cursor-pointer hover:bg-sunken' : 'cursor-not-allowed opacity-60',
      )}
    >
      <ProductImage product={product} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium">{product.name}</span>
        {details !== '' && <span className="text-xs text-ink-muted">{details}</span>}
        {!product.available && <span className="text-xs text-danger">{t.outOfStock}</span>}
      </span>
      {/* A store may show no price for what it does not sell now (ATB: 0.00). */}
      {product.available && (
        <span className="shrink-0 text-sm font-semibold tabular-nums">
          {formatMoney(product.price, product.currency)}
        </span>
      )}
    </button>
  );
}

/** The store's photo, or a package where it has none. Decorative: the name says what it is. */
export function ProductImage({ product }: { product: StoreProduct }): ReactElement {
  return (
    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface">
      {product.imageUrl === null ? (
        <Package aria-hidden="true" className="size-6 text-ink-muted" strokeWidth={1.5} />
      ) : (
        <img
          src={product.imageUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="size-full object-contain"
        />
      )}
    </span>
  );
}
