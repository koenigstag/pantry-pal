import {
  STORE_SIGN_IN_CODE_PATTERN,
  UA_PHONE_PATTERN,
  type StoreAccount,
  type StoreProviderInfo,
} from '@pantry-pal/shared';
import { observer } from 'mobx-react-lite';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactElement } from 'react';

import { messages } from '../../i18n/messages';
import { usePantryStore } from '../../stores/StoreContext';
import { cn } from '../../ui/cn';
import { Field, FIELD_CONTROL } from '../../ui/Field';
import { storeName } from './storeName';

const PRIMARY_BUTTON =
  'focus-ring h-10 cursor-pointer rounded-full bg-accent px-5 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50';
const QUIET_BUTTON =
  'focus-ring h-10 cursor-pointer rounded-full px-4 text-sm font-medium text-ink-muted transition-colors hover:bg-sunken hover:text-ink disabled:cursor-not-allowed disabled:opacity-50';

/** The phone as the store takes it, from however it was typed: `067 123 45 67`, `+380671234567`. */
export function toUaPhone(typed: string): string | null {
  const digits = typed.replace(/\D/g, '');
  const local = digits.slice(-9);
  if (local.length !== 9) return null;
  const phone = `+380${local}`;
  // Only a number that is all of it: no stray digits before the country or trunk code.
  const prefix = digits.slice(0, -9);
  if (!['', '0', '80', '380'].includes(prefix)) return null;
  return UA_PHONE_PATTERN.test(phone) ? phone : null;
}

/** `+380671234567` shown back to the user, mostly hidden: `+380 •• ••• 45 67`. */
function maskedPhone(phone: string): string {
  return `+380 •• ••• ${phone.slice(-4, -2)} ${phone.slice(-2)}`;
}

interface StoreSignInFormProps {
  provider: StoreProviderInfo;
  /** Once the account is linked. */
  onLinked: (account: StoreAccount) => void;
}

/**
 * Linking the user's own account at a store that orders into one (ATB): the
 * phone, then the code the store texts to it. Both steps are online REST
 * calls; the server signs in to the store and keeps the session, encrypted.
 */
export const StoreSignInForm = observer(function StoreSignInForm({
  provider,
  onLinked,
}: StoreSignInFormProps): ReactElement {
  const pantry = usePantryStore();
  const phoneFormId = useId();
  const codeFormId = useId();
  const [typedPhone, setTypedPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const t = messages.order.signIn;
  const store = storeName(provider);

  // The code field takes focus once the code is on its way.
  useEffect(() => {
    if (sentTo !== null) codeRef.current?.focus();
  }, [sentTo]);

  async function sendCode(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isBusy) return;
    const phone = toUaPhone(typedPhone);
    if (phone === null) {
      setFieldError(t.phoneInvalid);
      return;
    }
    setBusy(true);
    setFieldError(undefined);
    setError(null);
    const failure = await pantry.startStoreSignIn(provider.code, phone);
    setBusy(false);
    if (failure !== null) {
      setError(failure);
      return;
    }
    setCode('');
    setSentTo(phone);
  }

  async function confirm(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isBusy) return;
    const digits = code.replace(/\D/g, '');
    if (!STORE_SIGN_IN_CODE_PATTERN.test(digits)) {
      setFieldError(t.codeInvalid);
      return;
    }
    setBusy(true);
    setFieldError(undefined);
    setError(null);
    const result = await pantry.confirmStoreSignIn(provider.code, digits);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onLinked(result.value);
  }

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold">{t.title(store)}</h3>
      <p className="text-sm text-ink-muted">{t.intro(store)}</p>

      {sentTo === null ? (
        <form
          id={phoneFormId}
          noValidate
          onSubmit={(event) => void sendCode(event)}
          className="flex flex-col gap-3"
        >
          <Field label={t.phone} hint={t.phoneHint} error={fieldError}>
            {(props) => (
              <input
                {...props}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                enterKeyHint="send"
                placeholder="+380 67 123 45 67"
                value={typedPhone}
                readOnly={isBusy}
                onChange={(event) => {
                  setTypedPhone(event.target.value);
                  setFieldError(undefined);
                }}
                className={FIELD_CONTROL}
              />
            )}
          </Field>
          <Feedback error={error} />
          <div className="flex justify-end">
            <button type="submit" disabled={isBusy} className={PRIMARY_BUTTON}>
              {isBusy ? t.sending : t.sendCode}
            </button>
          </div>
        </form>
      ) : (
        <form
          id={codeFormId}
          noValidate
          onSubmit={(event) => void confirm(event)}
          className="flex flex-col gap-3"
        >
          <p aria-live="polite" className="text-sm">
            {t.codeSent(maskedPhone(sentTo))}
          </p>
          <Field label={t.code} error={fieldError}>
            {(props) => (
              <input
                {...props}
                ref={codeRef}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                enterKeyHint="done"
                maxLength={8}
                value={code}
                readOnly={isBusy}
                onChange={(event) => {
                  setCode(event.target.value);
                  setFieldError(undefined);
                }}
                className={cn(FIELD_CONTROL, 'tracking-[0.3em] tabular-nums')}
              />
            )}
          </Field>
          <Feedback error={error} />
          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setSentTo(null);
                setError(null);
                setFieldError(undefined);
              }}
              className={QUIET_BUTTON}
            >
              {t.otherPhone}
            </button>
            <button type="submit" disabled={isBusy} className={PRIMARY_BUTTON}>
              {isBusy ? t.confirming : t.confirm}
            </button>
          </div>
        </form>
      )}

      <p className="text-xs text-ink-muted">{t.privacy}</p>
    </div>
  );
});

function Feedback({ error }: { error: string | null }): ReactElement | null {
  if (error === null) return null;
  return (
    <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
      {error}
    </p>
  );
}
