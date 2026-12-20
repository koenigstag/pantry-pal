import { LOCALE } from './locale';

/*
 * Every formatter uses the page's language (`LOCALE`), not the browser's, so
 * numbers and dates match the catalog they appear in. It is fixed per page load,
 * which is why these can be built once.
 */

const numberFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 3 });
const pluralRules = new Intl.PluralRules(LOCALE);

/** Orders user-entered names: "Item 2" before "Item 10", case and accents ignored. */
export const nameCollator = new Intl.Collator(LOCALE, { numeric: true, sensitivity: 'base' });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

const percentFormat = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 });

/** A share out of 100 — how much of a unit is left — as the language writes it: `60%`, `60 %`. */
export function formatPercent(percent: number): string {
  return percentFormat.format(percent / 100);
}

const moneyFormats = new Map<string, Intl.NumberFormat>();

/**
 * A price in minor units (kopiykas, cents) of an ISO 4217 currency, as the
 * language writes it: `42,90 ₴`, `UAH 42.90`. How many minor units make one is
 * the currency's own — none for the yen — so it comes from `Intl` too.
 */
export function formatMoney(minorUnits: number, currency: string): string {
  let format = moneyFormats.get(currency);
  if (format === undefined) {
    try {
      format = new Intl.NumberFormat(LOCALE, { style: 'currency', currency });
    } catch {
      // Not a currency code `Intl` knows: the number, then the code.
      return `${formatNumber(minorUnits / 100)}\u00A0${currency}`;
    }
    moneyFormats.set(currency, format);
  }
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(minorUnits / 10 ** digits);
}

const listFormat = new Intl.ListFormat(LOCALE, { style: 'long', type: 'conjunction' });

/** `['Name', 'Notes']` -> `"Name and Notes"`, with the locale's own conjunction. */
export function formatList(values: readonly string[]): string {
  return listFormat.format(values);
}

const calendarDateFormat = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: 'medium',
  timeZone: 'UTC',
});
const instantFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });

/**
 * A `YYYY-MM-DD` calendar date (expiry, opened). It parses as UTC midnight, so it
 * is formatted in UTC too: in the user's own zone it could land on the day before.
 */
export function formatCalendarDate(isoDate: string): string {
  const date = new Date(isoDate);
  return Number.isNaN(date.getTime()) ? isoDate : calendarDateFormat.format(date);
}

/** An ISO-8601 instant (created, updated), in the user's own time zone. */
export function formatInstant(isoInstant: string): string {
  const date = new Date(isoInstant);
  return Number.isNaN(date.getTime()) ? isoInstant : instantFormat.format(date);
}

/** A time of day on the hour, as the user's language writes it: `09:00`, `9:00 AM`. */
export function formatHour(hour: number): string {
  return new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2000, 0, 1, hour),
  );
}

export type PluralForms = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;

/**
 * Picks the plural form `Intl.PluralRules` selects for `count`, and replaces
 * `#` in it with the formatted count. Languages with more forms than English
 * (`few`, `many`) add them without changing any call site.
 */
export function plural(count: number, forms: PluralForms): string {
  const form = forms[pluralRules.select(count)] ?? forms.other;
  return form.replaceAll('#', formatNumber(count));
}

const DIACRITICS = /\p{Diacritic}/gu;

/** Case- and accent-insensitive form of `text`, for matching what people type. */
export function normalizeForSearch(text: string): string {
  return text.normalize('NFD').replace(DIACRITICS, '').toLocaleLowerCase(LOCALE).trim();
}
