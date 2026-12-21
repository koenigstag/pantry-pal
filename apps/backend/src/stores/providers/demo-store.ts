import {
  localeLookupOrder,
  STORE_ORDER_STATUS,
  STORE_PROVIDER,
  type StoreProduct,
} from '@pantry-pal/shared';

import { matchScore, wordsOf } from '../product-search';
import type {
  ProviderOrder,
  ProviderOrderReceipt,
  StoreProvider,
  StoreRequestContext,
} from '../store-provider';
import {
  DEMO_CATALOG,
  type CatalogLanguage,
  type CatalogProduct,
  type CatalogSize,
} from './demo-catalog';

const LANGUAGES: readonly CatalogLanguage[] = ['en', 'uk', 'ru', 'de', 'fr', 'es'];

/** How each language writes a package's unit: `10 pcs`, `10 шт`, `900 мл`. */
const UNIT_LABELS: Readonly<
  Record<CatalogLanguage, Readonly<Record<CatalogSize['unit'], string>>>
> = {
  en: { g: 'g', kg: 'kg', ml: 'ml', l: 'l', pcs: 'pcs' },
  uk: { g: 'г', kg: 'кг', ml: 'мл', l: 'л', pcs: 'шт' },
  ru: { g: 'г', kg: 'кг', ml: 'мл', l: 'л', pcs: 'шт' },
  de: { g: 'g', kg: 'kg', ml: 'ml', l: 'l', pcs: 'Stk.' },
  fr: { g: 'g', kg: 'kg', ml: 'ml', l: 'l', pcs: 'pcs' },
  es: { g: 'g', kg: 'kg', ml: 'ml', l: 'l', pcs: 'uds.' },
};

function languageOf(locale: string): CatalogLanguage {
  for (const tag of localeLookupOrder(locale)) {
    const language = LANGUAGES.find((candidate) => candidate === tag);
    if (language !== undefined) return language;
  }
  return 'en';
}

function sizeLabel(size: CatalogSize, language: CatalogLanguage): string {
  const value = new Intl.NumberFormat(language).format(size.value);
  // A no-break space, so the number never ends a line apart from its unit.
  return `${value}\u00A0${UNIT_LABELS[language][size.unit]}`;
}

/** Every word a product can be found by, in every language: its names, then the rest. Computed once. */
const SEARCH_WORDS = new Map(
  DEMO_CATALOG.map((entry) => [
    entry.id,
    {
      names: [...new Set(Object.values(entry.names).flatMap(wordsOf))],
      aliases: [...new Set([...(entry.aliases ?? []), entry.brand ?? ''].flatMap(wordsOf))],
    },
  ]),
);

const BY_ID = new Map(DEMO_CATALOG.map((entry) => [entry.id, entry]));

/**
 * A store built into the server, for trying ordering out without an account at
 * a real one: a fixed catalog (`demo-catalog.ts`) searched in memory, and an
 * order that is taken at once and goes nowhere. On by default outside
 * production.
 */
export class DemoStoreProvider implements StoreProvider {
  readonly code = STORE_PROVIDER.Demo;
  readonly info = {
    code: STORE_PROVIDER.Demo,
    name: 'Demo store',
    currency: 'UAH',
    homepage: null,
    requiresAccount: false,
  };

  search(query: string, limit: number, context: StoreRequestContext): Promise<StoreProduct[]> {
    const language = languageOf(context.locale);
    const queryWords = wordsOf(query);

    const hits = DEMO_CATALOG.flatMap((entry) => {
      const words = SEARCH_WORDS.get(entry.id);
      const score = words === undefined ? 0 : matchScore(queryWords, words.names, words.aliases);
      // The words of the name shown break ties: a match in the user's own language first.
      const own = matchScore(queryWords, wordsOf(entry.names[language]));
      return score > 0 ? [{ entry, score, own }] : [];
    });
    const collator = new Intl.Collator(language);
    hits.sort(
      (a, b) =>
        b.score - a.score ||
        b.own - a.own ||
        collator.compare(a.entry.names[language], b.entry.names[language]),
    );

    return Promise.resolve(
      hits.slice(0, limit).map(({ entry }) => this.toProduct(entry, language)),
    );
  }

  products(ids: readonly string[], context: StoreRequestContext): Promise<StoreProduct[]> {
    const language = languageOf(context.locale);
    return Promise.resolve(
      ids.flatMap((id) => {
        const entry = BY_ID.get(id);
        return entry === undefined ? [] : [this.toProduct(entry, language)];
      }),
    );
  }

  /** Taken at once, under a number made from ours, so a replay gets the same one. */
  placeOrder(order: ProviderOrder): Promise<ProviderOrderReceipt> {
    return Promise.resolve({
      status: STORE_ORDER_STATUS.Placed,
      externalId: `DEMO-${order.id.slice(0, 8).toUpperCase()}`,
      externalUrl: null,
    });
  }

  private toProduct(entry: CatalogProduct, language: CatalogLanguage): StoreProduct {
    return {
      id: entry.id,
      name: entry.names[language],
      brand: entry.brand,
      packageSize: sizeLabel(entry.size, language),
      price: entry.price,
      currency: this.info.currency,
      imageUrl: null,
      url: null,
      available: entry.available,
    };
  }
}
