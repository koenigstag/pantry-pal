/*
 * Reading ATB's own pages: the search results, a product's page, and the
 * forms of its sign-in. Pure functions over HTML, so they are tested against
 * copies of real pages (`atb-pages.spec.ts`); when ATB changes its markup,
 * that is where it shows.
 *
 * Regular expressions over known markup rather than a DOM: every value read
 * here sits in an attribute or a short element of a fixed shape.
 */

/** A product card in ATB's search results. */
export interface AtbListing {
  /** The product page's path segment, `kefir-420g-galicina-25`: our id for it. */
  slug: string;
  name: string;
  brand: string | null;
  /** Kopiykas, per piece or per kilogram (`measure`). */
  price: number;
  imageUrl: string | null;
  available: boolean;
  measure: AtbMeasure;
}

/** How ATB sells a product: by the piece, or by weight, priced per kilogram. */
export type AtbMeasure = 'unit' | 'weight';

/** What a product's page says, and what its cart needs. */
export interface AtbProductPage {
  name: string;
  brand: string | null;
  /** `null` for a product the shop does not sell now, which ATB shows without a price. */
  price: number | null;
  imageUrl: string | null;
  available: boolean;
  measure: AtbMeasure;
  /** ATB's ids for the cart: the product, the shop whose prices the page shows, and the listing. */
  productId: string;
  shopId: string;
  itemId: string | null;
}

/** An HTML form: where it goes, and its fields as the page fills them. */
export interface PageForm {
  action: string;
  method: string;
  fields: PageField[];
}

export interface PageField {
  name: string;
  type: string;
  value: string;
  disabled: boolean;
  hidden: boolean;
  maxLength: number | null;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0',
};

/** Text as the page shows it: entities decoded, the markup's line breaks and indents collapsed. */
export function decodeHtml(text: string): string {
  return (
    text
      .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
        if (code.startsWith('#x') || code.startsWith('#X')) {
          return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
        }
        if (code.startsWith('#')) return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
        return ENTITIES[code.toLowerCase()] ?? entity;
      })
      // Runs of the page's own spacing, not the no-break spaces it wrote on purpose.
      .replace(/[ \t\r\n\f]+/g, ' ')
      .replace(/^ | $/g, '')
  );
}

/** `34.30` in hryvnias as kopiykas, without passing through a float; `null` if it is not a price. */
export function priceToKopiykas(text: string): number | null {
  const match = /^\s*(\d{1,7})(?:[.,](\d{1,2}))?\s*$/.exec(text);
  if (match === null) return null;
  const [, hryvnias = '0', kopiykas = ''] = match;
  return Number(hryvnias) * 100 + Number(kopiykas.padEnd(2, '0'));
}

/** An attribute's value in a tag's source, decoded. */
function attribute(source: string, name: string): string | null {
  const match = new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i').exec(source);
  return match === null ? null : decodeHtml(match[1] ?? '');
}

/** What one package holds, read from the name ATB gives it: `Кефір 420г Галичина` holds `420 г`. */
export function packageSizeOf(name: string, measure: AtbMeasure): string | null {
  if (measure === 'weight') return '1\u00A0кг';
  const match = /(\d+(?:[.,]\d+)?)\s?(кг|г|мл|л|шт)(?![\p{L}])/iu.exec(name);
  if (match === null) return null;
  return `${match[1]}\u00A0${(match[2] ?? '').toLowerCase()}`;
}

/** The product cards of a search results page, in the order ATB ranks them. */
export function parseSearchResults(html: string): AtbListing[] {
  const cards = html.split(/(?=<article\b[^>]*\bcatalog-item\b)/).slice(1);

  return cards.flatMap((card): AtbListing[] => {
    const end = card.indexOf('</article>');
    const source = end === -1 ? card : card.slice(0, end);
    const opening = /^<article\b[^>]*>/.exec(source)?.[0] ?? '';

    const slug = /href="\/(?:ru\/)?product\/([^"?#/]+)"/.exec(source)?.[1];
    const title = /catalog-item__title[^>]*>\s*<a\b[^>]*>([^<]*)<\/a>/.exec(source)?.[1];
    const price = /<data\s+value="([^"]*)"\s+class="product-price__top"/.exec(source)?.[1];
    if (slug === undefined || title === undefined || price === undefined) return [];

    const kopiykas = priceToKopiykas(price);
    if (kopiykas === null) return [];

    const image = /<img\b[^>]*\bclass="catalog-item__img"[^>]*>/.exec(source)?.[0];
    return [
      {
        slug: decodeURIComponent(slug),
        name: decodeHtml(title),
        brand: attribute(source, 'data-brand') || null,
        price: kopiykas,
        imageUrl: image === undefined ? null : attribute(image, 'src'),
        available: !/\bcatalog-item--not-available\b/.test(opening),
        measure: attribute(source, 'data-current-measure') === 'weight' ? 'weight' : 'unit',
      },
    ];
  });
}

interface JsonLdProduct {
  '@type'?: unknown;
  name?: unknown;
  sku?: unknown;
  image?: unknown;
  brand?: { name?: unknown } | unknown;
  offers?: { price?: unknown; availability?: unknown } | unknown;
}

function jsonLdProduct(html: string): JsonLdProduct | null {
  const blocks = html.matchAll(
    /<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const [, body = ''] of blocks) {
    let value: unknown;
    try {
      value = JSON.parse(body);
    } catch {
      continue;
    }
    const candidates = Array.isArray(value) ? value : [value];
    for (const candidate of candidates) {
      if (
        typeof candidate === 'object' &&
        candidate !== null &&
        (candidate as JsonLdProduct)['@type'] === 'Product'
      ) {
        return candidate as JsonLdProduct;
      }
    }
  }
  return null;
}

const text = (value: unknown): string | null =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : null;

/**
 * A product's page: its schema.org `Product` (price, stock, the product id as
 * `sku`), its heading for the name — the structured data's name is dressed up
 * for search engines — and the cart's ids from the page's add-to-cart block.
 *
 * A product the shop does not sell now has no `Product` at all: ATB keeps the
 * heading and the cart block, shows a price of 0.00, and its cart calls it out
 * of stock. Such a page reads as unavailable, without a price. `null` when the
 * page has no product.
 */
export function parseProductPage(html: string): AtbProductPage | null {
  const product = jsonLdProduct(html);
  const block = /<div\b[^>]*\bdata-productid="[^"]*"[^>]*>/.exec(html)?.[0] ?? '';
  const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1];

  const productId = attribute(block, 'data-productid') ?? text(product?.sku);
  const shopId = attribute(block, 'data-shopid');
  const name = heading === undefined ? null : decodeHtml(heading.replace(/<[^>]*>/g, ''));
  if (productId === null || shopId === null || !name) return null;
  const cart = {
    measure: attribute(block, 'data-current-measure') === 'weight' ? 'weight' : 'unit',
    productId,
    shopId,
    itemId: attribute(block, 'data-itemid'),
  } as const;

  if (product === null) {
    return {
      name,
      brand: attribute(block, 'data-brand') || null,
      price: null,
      imageUrl: /<meta\b[^>]*\bproperty="og:image"[^>]*\bcontent="([^"]+)"/.exec(html)?.[1] ?? null,
      available: false,
      ...cart,
    };
  }
  const offers = (product.offers ?? {}) as { price?: unknown; availability?: unknown };
  const price = priceToKopiykas(text(offers.price) ?? '');
  if (price === null) return null;
  const brand = (product.brand ?? {}) as { name?: unknown };
  return {
    name,
    brand: text(brand.name) || null,
    price,
    imageUrl: text(product.image),
    available: (text(offers.availability) ?? '').endsWith('InStock'),
    ...cart,
  };
}

/**
 * The minimum order ATB's own script assumes when its cart page states none:
 * the page puts it only on the order button while that is disabled.
 */
export const ATB_DEFAULT_MINIMUM_ORDER = 19_900;

/**
 * The cart page's minimum order (`data-minsumorder` on the disabled order
 * button, else ATB's own default) and what the cart holds already
 * (`total-amount`, 0 for an empty cart), in kopiykas.
 */
export function parseCartTotals(html: string): { minimum: number; inCart: number } {
  const minimum = /\bdata-minsumorder="([^"]*)"/.exec(html)?.[1];
  const total = /class="total-amount"[^>]*>\s*([\d.,]+)/.exec(html)?.[1];
  return {
    minimum: (minimum === undefined ? null : priceToKopiykas(minimum)) ?? ATB_DEFAULT_MINIMUM_ORDER,
    inCart: (total === undefined ? null : priceToKopiykas(total)) ?? 0,
  };
}

/** The CSRF token the site's scripts send with every write, from the page's `<meta>`. */
export function parseCsrfToken(html: string): string | null {
  const meta = /<meta\b[^>]*name="csrf-token"[^>]*>/.exec(html)?.[0];
  return meta === undefined ? null : attribute(meta, 'content');
}

/**
 * Whether the page was served to a signed-in visitor. A signed-out one is
 * offered ATB ID's sign-in link in the header, which a signed-in one is not.
 */
export function isSignedIn(html: string): boolean {
  return !html.includes('href="/oidcauth?authclient=oidc"');
}

/** Every form on a page, with its fields as the page fills them. */
export function parseForms(html: string): PageForm[] {
  return [...html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)].map(
    ([, opening = '', body = '']) => ({
      action: attribute(opening, 'action') ?? '',
      method: (attribute(opening, 'method') ?? 'get').toLowerCase(),
      fields: [...body.matchAll(/<input\b[^>]*>/gi)].flatMap(([tag]): PageField[] => {
        const name = attribute(tag, 'name');
        if (name === null || name === '') return [];
        const maxLength = attribute(tag, 'maxlength');
        return [
          {
            name,
            type: (attribute(tag, 'type') ?? 'text').toLowerCase(),
            value: attribute(tag, 'value') ?? '',
            disabled: /\sdisabled(?:\s|=|\/?>|$)/i.test(tag),
            hidden: /\shidden(?:\s|=|\/?>|$)/i.test(tag) || attribute(tag, 'type') === 'hidden',
            maxLength: maxLength === null ? null : Number(maxLength),
          },
        ];
      }),
    }),
  );
}

/** What a sign-in page says above its form — a prompt, or why it refused — for a refusal's words. */
export function signInMessage(html: string): string | null {
  const flash = /<div\b[^>]*id="[^"]*flash[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1];
  const source = flash ?? /<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(html)?.[1];
  if (source === undefined) return null;
  const message = decodeHtml(source.replace(/<[^>]*>/g, ' '));
  return message === '' ? null : message;
}
