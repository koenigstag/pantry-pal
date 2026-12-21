import type { ShoppingList, StoreProviderInfo } from '@pantry-pal/shared';
import { Circle, CircleCheck, LogOut } from 'lucide-react';
import { observer } from 'mobx-react-lite';
import { useState, type ReactElement } from 'react';

import { messages } from '../../i18n/messages';
import { useNotices, usePantryStore } from '../../stores/StoreContext';
import { Dialog } from '../../ui/Dialog';
import { SheetButton } from '../../ui/SheetButton';
import { CancelButton } from '../storage/ItemSheets';
import { storeName } from './storeName';

interface StoreSheetProps {
  /** The list whose store is being chosen; `null` keeps the sheet closed. */
  list: ShoppingList | null;
  onClose: () => void;
}

/**
 * Which online store a list is ordered from, or none: one choice per store the
 * server offers. Picking one saves it at once, online, and closes the sheet;
 * an error shows inside it, since it covers the page's notices.
 */
export function StoreSheet({ list, onClose }: StoreSheetProps): ReactElement {
  return (
    <Dialog
      variant="sheet"
      open={list !== null}
      onClose={onClose}
      title={list === null ? '' : messages.order.storeSheetTitle(list.name)}
    >
      {list !== null && <StoreChoices key={list.id} list={list} onClose={onClose} />}
    </Dialog>
  );
}

const StoreChoices = observer(function StoreChoices({
  list,
  onClose,
}: {
  list: ShoppingList;
  onClose: () => void;
}): ReactElement {
  const pantry = usePantryStore();
  const notices = useNotices();
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const t = messages.order;

  const current = pantry.storeFor(list.id)?.code ?? null;
  const signedIn = pantry.storeProviders.flatMap((provider) => {
    const account = provider.requiresAccount ? pantry.storeAccount(provider.code) : null;
    return account === null ? [] : [{ provider, account }];
  });

  async function signOut(provider: StoreProviderInfo): Promise<void> {
    setBusy(true);
    setError(null);
    const failure = await pantry.unlinkStoreAccount(provider.code);
    setBusy(false);
    if (failure !== null) {
      setError(failure);
      return;
    }
    notices.info(t.account.signedOut(storeName(provider)));
  }

  /** Whether a store is the list's, and whose account it orders into, as its second line. */
  function hintFor(provider: StoreProviderInfo): string | undefined {
    const account = signedIn.find((linked) => linked.provider.code === provider.code)?.account;
    const parts = [
      provider.code === current ? t.current : null,
      account === undefined ? null : t.account.signedInAs(account.label),
    ].filter((part) => part !== null);
    return parts.length === 0 ? undefined : parts.join(' · ');
  }

  async function choose(code: string | null): Promise<void> {
    if (code === current) {
      onClose();
      return;
    }
    setBusy(true);
    setError(null);
    const failure = await pantry.setListStore(list.id, code);
    setBusy(false);
    if (failure !== null) {
      setError(failure);
      return;
    }
    onClose();
    const chosen = pantry.storeProviders.find((provider) => provider.code === code);
    notices.info(
      chosen === undefined ? t.storeCleared(list.name) : t.storeSaved(storeName(chosen), list.name),
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="-mt-1 mb-1 text-sm text-ink-muted">{t.storeSheetHint}</p>
      {error !== null && (
        <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {pantry.storeProviders.map((provider) => (
          <li key={provider.code}>
            <SheetButton
              icon={provider.code === current ? CircleCheck : Circle}
              label={storeName(provider)}
              hint={hintFor(provider)}
              unavailable={isBusy}
              onClick={() => void choose(provider.code)}
            />
          </li>
        ))}
        <li>
          <SheetButton
            icon={current === null ? CircleCheck : Circle}
            label={t.noStore}
            hint={current === null ? t.current : t.noStoreHint}
            unavailable={isBusy}
            onClick={() => void choose(null)}
          />
        </li>
      </ul>
      {signedIn.length > 0 && (
        <ul className="flex flex-col gap-2 border-t border-line pt-2">
          {signedIn.map(({ provider }) => (
            <li key={provider.code}>
              <SheetButton
                icon={LogOut}
                label={t.account.signOut(storeName(provider))}
                unavailable={isBusy}
                onClick={() => void signOut(provider)}
              />
            </li>
          ))}
        </ul>
      )}
      <CancelButton onClick={onClose} />
    </div>
  );
});
