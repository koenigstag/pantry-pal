import {
  createId,
  MAX_STORE_ORDER_COMMENT_LENGTH,
  MAX_STORE_ORDER_QUANTITY,
  STORE_MATCH,
  STORE_ORDER_STATUS,
  type ShoppingList,
  type StoreOrder,
  type StoreMinimumOrder,
  type StoreOrderDraft,
  type StoreProduct,
  type StoreProviderInfo,
} from '@pantry-pal/shared';
import { CircleCheck, ExternalLink, Minus, Plus } from 'lucide-react';
import { observer } from 'mobx-react-lite';
import { useEffect, useId, useRef, useState, type ReactElement } from 'react';

import { formatInstant, formatMoney, formatNumber } from '../../i18n/format';
import { messages } from '../../i18n/messages';
import { usePantryStore } from '../../stores/StoreContext';
import { cn } from '../../ui/cn';
import { Dialog } from '../../ui/Dialog';
import { Field, FIELD_TEXTAREA } from '../../ui/Field';
import { IconButton } from '../../ui/IconButton';
import {
  initialLines,
  markRefused,
  orderedLines,
  shortOfMinimum,
  toOrderDto,
  totalOf,
  withProduct,
  withQuantity,
  type OrderFormLine,
} from './orderForm';
import { ProductImage, ProductPickerSheet } from './ProductPickerSheet';
import { storeName } from './storeName';
import { StoreSignInForm } from './StoreSignInForm';

const QUIET_BUTTON =
  'focus-ring h-10 cursor-pointer rounded-full px-4 text-sm font-medium text-ink-muted transition-colors hover:bg-sunken hover:text-ink disabled:cursor-not-allowed disabled:opacity-50';
const PRIMARY_BUTTON =
  'focus-ring h-10 cursor-pointer rounded-full bg-accent px-5 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

/**
 * The form loading, failed to load, filled in, or the order placed — or, for a
 * store that orders into the user's own account, signing in there first: before
 * the form loads (`draft` null), or when the store has signed the user out, after
 * which the form comes back as it was.
 */
type View =
  | { kind: 'loading' }
  | { kind: 'failed'; error: string }
  | { kind: 'sign-in'; provider: StoreProviderInfo; draft: StoreOrderDraft | null }
  | { kind: 'form'; draft: StoreOrderDraft }
  | { kind: 'placed'; draft: StoreOrderDraft; order: StoreOrder };

/** What a list's orders show as the last one: one the store took, or that waits in its cart. */
const isSent = (order: StoreOrder): boolean =>
  order.status === STORE_ORDER_STATUS.Placed || order.status === STORE_ORDER_STATUS.InCart;

interface OrderDialogProps {
  /** The list to order; `null` keeps the dialog closed. */
  list: ShoppingList | null;
  onClose: () => void;
}

/**
 * Ordering a list from its store. Opening it asks the server for the order
 * form: each entry still to buy, matched to one of the store's products. The
 * user checks each match, picks another product for any (`ProductPickerSheet`),
 * sets how many packages, unticks what they will buy elsewhere, and orders.
 * The server sends the order to the store its own way, and ticks off what was
 * ordered, which moves into the cart.
 *
 * Everything here needs the server. Each order carries an id made when the
 * form opens; an order whose answer never arrived is sent again under the same
 * id, so it is never placed twice, and a refused one gets a new id.
 *
 * A store that orders into the user's own account (ATB) asks them to sign in
 * there first (`StoreSignInForm`), and the order then waits in their cart at
 * the store, to be finished on its site.
 */
export const OrderDialog = observer(function OrderDialog({
  list,
  onClose,
}: OrderDialogProps): ReactElement {
  const pantry = usePantryStore();
  const formId = useId();
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [lines, setLines] = useState<readonly OrderFormLine[]>([]);
  const [comment, setComment] = useState('');
  const [orderId, setOrderId] = useState(createId);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [picking, setPicking] = useState<number | null>(null);
  const [lastOrder, setLastOrder] = useState<StoreOrder | null>(null);
  /** Which opening an answer belongs to: one arriving after the dialog closed, or reopened, is dropped. */
  const opening = useRef(0);
  const t = messages.order;

  const listId = list?.id ?? null;

  async function load(id: string): Promise<void> {
    const current = opening.current;
    setView({ kind: 'loading' });
    setError(null);
    const [draft, orders] = await Promise.all([pantry.orderDraft(id), pantry.listOrders(id)]);
    if (opening.current !== current) return;

    if (!draft.ok) {
      setView({ kind: 'failed', error: draft.error });
      return;
    }
    setLines(initialLines(draft.value));
    setView({ kind: 'form', draft: draft.value });
    setLastOrder(orders.ok ? (orders.value.find(isSent) ?? null) : null);
  }

  /** Signed in at the store: the form loads, or comes back as it was. */
  function linked(): void {
    if (view.kind !== 'sign-in' || listId === null) return;
    if (view.draft === null) void load(listId);
    else setView({ kind: 'form', draft: view.draft });
    setError(null);
  }

  // Every opening starts afresh, with a new order id.
  useEffect(() => {
    opening.current += 1;
    if (listId === null) return;
    setLines([]);
    setComment('');
    setOrderId(createId());
    setPicking(null);
    setLastOrder(null);
    const bound = pantry.storeFor(listId);
    if (bound?.requiresAccount === true && pantry.storeAccount(bound.code) === null) {
      setError(null);
      setView({ kind: 'sign-in', provider: bound, draft: null });
      return;
    }
    void load(listId);
    // `load` reads the store, which is stable for the dialog's life.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [listId]);

  function close(): void {
    if (isBusy) return;
    onClose();
  }

  function updateLine(index: number, change: (line: OrderFormLine) => OrderFormLine): void {
    setLines((current) => current.map((line, at) => (at === index ? change(line) : line)));
    setError(null);
  }

  async function place(): Promise<void> {
    if (view.kind !== 'form' || list === null || isBusy) return;
    const ordered = orderedLines(lines);
    if (ordered.length === 0) {
      setError(t.nothingChosen);
      return;
    }
    if (ordered.some((line) => line.refused)) {
      setError(t.errors.unavailable);
      return;
    }

    setBusy(true);
    setError(null);
    const result = await pantry.placeOrder(
      list.id,
      toOrderDto(orderId, view.draft.provider.code, lines, comment),
    );
    setBusy(false);

    if (result.ok) {
      setView({ kind: 'placed', draft: view.draft, order: result.order });
      return;
    }
    if (!result.sameId) setOrderId(createId());
    if (result.accountRequired) {
      // Signed out at the store: sign in again, and the form comes back as it is.
      setView({ kind: 'sign-in', provider: view.draft.provider, draft: view.draft });
      return;
    }
    setError(result.error);
    if (result.unavailable.length > 0) {
      setLines((current) => markRefused(current, result.unavailable));
    }
  }

  const provider =
    view.kind === 'form' || view.kind === 'placed'
      ? view.draft.provider
      : view.kind === 'sign-in'
        ? view.provider
        : null;
  const account = provider?.requiresAccount === true ? pantry.storeAccount(provider.code) : null;
  const store = provider === null ? (list === null ? null : pantry.storeFor(list.id)) : provider;
  const title = store === null ? '' : t.title(storeName(store));
  const total = totalOf(lines);
  const orderedCount = orderedLines(lines).length;
  const currency = provider?.currency ?? 'UAH';
  const canPlace = view.kind === 'form' && orderedCount > 0 && !isBusy;

  return (
    <Dialog
      variant="fullscreen"
      open={list !== null}
      onClose={close}
      title={title}
      headerEnd={
        view.kind === 'form' && lines.length > 0 ? (
          <button
            type="submit"
            form={formId}
            aria-disabled={!canPlace || undefined}
            className={PRIMARY_BUTTON}
          >
            {isBusy ? t.placing : t.placeShort}
          </button>
        ) : view.kind === 'placed' ? (
          <button type="button" onClick={onClose} className={PRIMARY_BUTTON}>
            {t.done}
          </button>
        ) : undefined
      }
    >
      {/* The dialog scrolls; the total stays at the foot of it while the lines scroll past. */}
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4 px-4 pt-4 pb-4 md:px-6 md:pt-6">
        {view.kind === 'loading' && (
          <p aria-live="polite" className="py-16 text-center text-ink-muted">
            {pantry.isOnline ? t.loading : t.offline}
          </p>
        )}

        {view.kind === 'sign-in' && (
          <StoreSignInForm key={view.provider.code} provider={view.provider} onLinked={linked} />
        )}

        {view.kind === 'failed' && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <p role="alert" className="max-w-md text-ink-muted">
              {view.error}
            </p>
            <button
              type="button"
              onClick={() => listId !== null && void load(listId)}
              className={PRIMARY_BUTTON}
            >
              {messages.common.retry}
            </button>
          </div>
        )}

        {view.kind === 'form' && provider !== null && (
          <form
            id={formId}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void place();
            }}
            className="flex flex-1 flex-col gap-4"
          >
            {lines.length === 0 ? (
              <p className="py-16 text-center text-ink-muted">{t.nothingToOrder}</p>
            ) : (
              <>
                <p className="text-sm text-ink-muted">{t.intro}</p>
                <ul className="flex flex-col gap-3">
                  {lines.map((line, index) => (
                    <OrderLine
                      key={line.draft.entryId}
                      line={line}
                      storeLabel={storeName(provider)}
                      disabled={isBusy}
                      onToggle={() =>
                        updateLine(index, (current) => ({
                          ...current,
                          included: !current.included,
                        }))
                      }
                      onQuantity={(quantity) =>
                        updateLine(index, (current) => withQuantity(current, quantity))
                      }
                      onPick={() => setPicking(index)}
                    />
                  ))}
                </ul>

                <Field label={t.comment} hint={t.commentHint} error={undefined}>
                  {(props) => (
                    <textarea
                      {...props}
                      value={comment}
                      maxLength={MAX_STORE_ORDER_COMMENT_LENGTH}
                      rows={2}
                      readOnly={isBusy}
                      onChange={(event) => setComment(event.target.value)}
                      className={FIELD_TEXTAREA}
                    />
                  )}
                </Field>

                {account !== null && (
                  <p className="text-xs text-ink-muted">{t.account.signedInAs(account.label)}</p>
                )}
                {lastOrder !== null && (
                  <p className="text-xs text-ink-muted">
                    {lastOrder.externalId === null
                      ? t.lastCart(formatInstant(lastOrder.createdAt))
                      : t.lastOrder(formatInstant(lastOrder.createdAt), lastOrder.externalId)}
                  </p>
                )}

                <BelowMinimum
                  storeLabel={storeName(provider)}
                  minimum={view.draft.minimumOrder}
                  total={total}
                  currency={currency}
                />

                {error !== null && (
                  <p
                    role="alert"
                    className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger"
                  >
                    {error}
                  </p>
                )}

                <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                  <p className="flex flex-1 flex-col">
                    <span className="text-xs text-ink-muted">
                      {t.total} · {t.products(orderedCount)}
                    </span>
                    <span className="text-lg font-semibold tabular-nums">
                      {formatMoney(total, currency)}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={close}
                    disabled={isBusy}
                    className={cn(QUIET_BUTTON, 'hidden md:block')}
                  >
                    {messages.common.cancel}
                  </button>
                  <button
                    type="submit"
                    aria-disabled={!canPlace || undefined}
                    className={PRIMARY_BUTTON}
                  >
                    {isBusy ? t.placing : t.place(formatMoney(total, currency))}
                  </button>
                </div>
              </>
            )}
          </form>
        )}

        {view.kind === 'placed' && provider !== null && (
          <Placed
            order={view.order}
            storeLabel={storeName(provider)}
            minimum={view.draft.minimumOrder}
            onDone={onClose}
          />
        )}
      </div>

      <ProductPickerSheet
        line={picking === null ? null : (lines[picking] ?? null)}
        provider={provider?.code ?? ''}
        onPick={(product: StoreProduct) => {
          if (picking !== null) updateLine(picking, (current) => withProduct(current, product));
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
    </Dialog>
  );
});

interface OrderLineProps {
  line: OrderFormLine;
  storeLabel: string;
  disabled: boolean;
  onToggle: () => void;
  onQuantity: (quantity: number) => void;
  onPick: () => void;
}

/** One entry of the list, and the store's product it is ordered as. */
const OrderLine = observer(function OrderLine({
  line,
  storeLabel,
  disabled,
  onToggle,
  onQuantity,
  onPick,
}: OrderLineProps): ReactElement {
  const pantry = usePantryStore();
  const t = messages.order;
  const { draft, product } = line;

  // How many the list says, in the item's own unit where this device knows the item.
  const item = pantry.itemsById.get(draft.itemId);
  const amount =
    item === undefined
      ? formatNumber(draft.quantity)
      : `${formatNumber(draft.quantity)} ${pantry.unitName(item.unit, draft.quantity)}`;
  const details =
    product === null
      ? ''
      : [product.brand, product.packageSize, t.each(formatMoney(product.price, product.currency))]
          .filter((part) => part !== null)
          .join(' · ');

  return (
    <li
      className={cn(
        'flex flex-col gap-2 rounded-xl border p-3',
        line.refused && line.included ? 'border-danger' : 'border-line',
        !line.included && 'bg-sunken',
      )}
    >
      <label className="flex cursor-pointer items-start gap-3 has-disabled:cursor-not-allowed">
        <input
          type="checkbox"
          checked={line.included}
          disabled={disabled || product === null}
          onChange={onToggle}
          aria-label={t.include(draft.itemName)}
          className="focus-ring mt-0.5 size-5 shrink-0 cursor-pointer accent-accent"
        />
        <span className="flex min-w-0 flex-col">
          <span className={cn('font-medium', !line.included && 'text-ink-muted')}>
            {draft.itemName}
          </span>
          <span className="text-xs text-ink-muted">{t.onList(amount)}</span>
        </span>
      </label>

      {product === null ? (
        <div className="ms-8 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink-muted">{t.noMatch(storeLabel)}</p>
          <button
            type="button"
            disabled={disabled}
            onClick={onPick}
            className="focus-ring h-9 cursor-pointer rounded-full bg-accent-soft px-4 text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-on-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t.choose}
          </button>
        </div>
      ) : (
        <div className={cn('ms-8 flex flex-col gap-2', !line.included && 'opacity-60')}>
          <div className="flex items-center gap-3 rounded-lg bg-sunken p-2">
            <ProductImage product={product} />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium">{product.name}</span>
              {details !== '' && <span className="text-xs text-ink-muted">{details}</span>}
              {draft.matchedBy === STORE_MATCH.Remembered && product.id === draft.product?.id && (
                <span className="text-xs font-medium text-accent">{t.remembered}</span>
              )}
              {line.refused && <span className="text-xs text-danger">{t.pickAnother}</span>}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button type="button" disabled={disabled} onClick={onPick} className={QUIET_BUTTON}>
              {t.change}
            </button>
            <div className="flex items-center gap-0.5">
              <IconButton
                icon={Minus}
                label={t.fewerPackages(product.name)}
                size="sm"
                disabled={disabled || !line.included || line.quantity <= 1}
                onClick={() => onQuantity(line.quantity - 1)}
                className="text-ink-muted hover:bg-surface hover:text-ink"
              />
              <output
                aria-label={t.packages(product.name)}
                className="min-w-6 text-center text-sm font-semibold tabular-nums"
              >
                {formatNumber(line.quantity)}
              </output>
              <IconButton
                icon={Plus}
                label={t.morePackages(product.name)}
                size="sm"
                disabled={disabled || !line.included || line.quantity >= MAX_STORE_ORDER_QUANTITY}
                onClick={() => onQuantity(line.quantity + 1)}
                className="text-accent hover:bg-accent-soft"
              />
              <span className="ms-2 min-w-20 text-end text-sm font-semibold tabular-nums">
                {formatMoney(product.price * line.quantity, product.currency)}
              </span>
            </div>
          </div>
        </div>
      )}
    </li>
  );
});

/** The store took the order. Replaces the form, so its heading takes focus. */
/**
 * Says how much more a store's minimum order needs, counting what the user's
 * cart there holds already. Only a warning: the order can still be sent, and
 * filled up on the store's site.
 */
function BelowMinimum({
  storeLabel,
  minimum,
  total,
  currency,
}: {
  storeLabel: string;
  minimum: StoreMinimumOrder | null;
  total: number;
  currency: string;
}): ReactElement | null {
  const short = shortOfMinimum(minimum, total);
  if (minimum === null || short === null) return null;
  return (
    <p className="rounded-lg bg-warn-soft px-4 py-3 text-start text-sm text-ink">
      {messages.order.belowMinimum(
        storeLabel,
        formatMoney(minimum.amount, currency),
        formatMoney(short, currency),
      )}
    </p>
  );
}

function Placed({
  order,
  storeLabel,
  minimum,
  onDone,
}: {
  order: StoreOrder;
  storeLabel: string;
  minimum: StoreMinimumOrder | null;
  onDone: () => void;
}): ReactElement {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const t = messages.order;

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const inCart = order.status === STORE_ORDER_STATUS.InCart;

  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <CircleCheck aria-hidden="true" className="size-12 text-success" strokeWidth={1.5} />
      <h3 ref={headingRef} tabIndex={-1} className="text-xl font-semibold focus:outline-none">
        {inCart ? t.inCart.title(storeLabel) : t.placed}
      </h3>
      {order.externalId !== null && (
        <p className="text-ink-muted">{t.placedNumber(storeLabel, order.externalId)}</p>
      )}
      <p className="text-lg font-semibold tabular-nums">
        {formatMoney(order.total, order.currency)}
      </p>
      {inCart && <p className="max-w-md text-ink">{t.inCart.text(storeLabel)}</p>}
      {inCart && (
        <div className="max-w-md">
          <BelowMinimum
            storeLabel={storeLabel}
            minimum={minimum}
            total={order.total}
            currency={order.currency}
          />
        </div>
      )}
      <p className="max-w-md text-sm text-ink-muted">{t.placedCart}</p>
      {order.externalUrl !== null &&
        (inCart ? (
          <a
            href={order.externalUrl}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(PRIMARY_BUTTON, 'inline-flex items-center gap-1.5')}
          >
            {t.inCart.open(storeLabel)}
            <ExternalLink aria-hidden="true" className="size-4" />
          </a>
        ) : (
          <a
            href={order.externalUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="focus-ring inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent-soft"
          >
            {t.viewAtStore}
            <ExternalLink aria-hidden="true" className="size-4" />
          </a>
        ))}
      <button type="button" onClick={onDone} className={cn(PRIMARY_BUTTON, 'mt-2 hidden md:block')}>
        {t.done}
      </button>
    </div>
  );
}
