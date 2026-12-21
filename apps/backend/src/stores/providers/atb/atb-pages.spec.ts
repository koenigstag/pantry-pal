import { describe, expect, it } from 'vitest';

import {
  ATB_DEFAULT_MINIMUM_ORDER,
  decodeHtml,
  isSignedIn,
  packageSizeOf,
  parseCartTotals,
  parseCsrfToken,
  parseForms,
  parseProductPage,
  parseSearchResults,
  priceToKopiykas,
  signInMessage,
} from './atb-pages';
import {
  cartPage,
  codeForm,
  page,
  phoneForm,
  productPage,
  searchCard,
  unsoldProductPage,
} from './atb.fixtures';

describe('priceToKopiykas', () => {
  it('reads hryvnias with kopiykas, without a float', () => {
    expect(priceToKopiykas('34.30')).toBe(3430);
    expect(priceToKopiykas('485.00')).toBe(48500);
    expect(priceToKopiykas('19.9')).toBe(1990);
    expect(priceToKopiykas('7')).toBe(700);
    expect(priceToKopiykas('0,99')).toBe(99);
  });

  it('refuses what is not a price', () => {
    expect(priceToKopiykas('')).toBeNull();
    expect(priceToKopiykas('34.305')).toBeNull();
    expect(priceToKopiykas('грн')).toBeNull();
  });
});

describe('packageSizeOf', () => {
  it('reads the size from the name ATB gives a product', () => {
    expect(packageSizeOf('Кефір 420г Галичина 2,5%', 'unit')).toBe('420\u00A0г');
    expect(packageSizeOf('Вода 1,5л Моршинська', 'unit')).toBe('1,5\u00A0л');
    expect(packageSizeOf('Молоко 900 мл Яготинське', 'unit')).toBe('900\u00A0мл');
    expect(packageSizeOf('Яйця курячі 10шт', 'unit')).toBe('10\u00A0шт');
  });

  it('prices weighed products per kilogram', () => {
    expect(packageSizeOf('Яблука Голден', 'weight')).toBe('1\u00A0кг');
  });

  it('does not take a size out of the middle of a word', () => {
    expect(packageSizeOf('Напій 2гармонія', 'unit')).toBeNull();
  });
});

describe('parseSearchResults', () => {
  it('reads every card, in order, with its price in kopiykas', () => {
    const html = page(
      searchCard() +
        searchCard({
          slug: 'moloko-900g-agotinske-26',
          name: 'Молоко 900г Яготинське 2,6%',
          price: '42.90',
          brand: 'Яготинське',
        }),
    );

    expect(parseSearchResults(html)).toEqual([
      {
        slug: 'kefir-420g-galicina-25',
        name: 'Кефір 420г Галичина 2,5%',
        brand: 'Галичина',
        price: 3430,
        imageUrl: 'https://src.zakaz.atbmarket.com/cache/photos/121899/catalog_list_121899.jpg',
        available: true,
        measure: 'unit',
      },
      expect.objectContaining({ slug: 'moloko-900g-agotinske-26', price: 4290 }),
    ]);
  });

  it('marks a card ATB shows as not available', () => {
    const [listing] = parseSearchResults(page(searchCard({ available: false })));
    expect(listing?.available).toBe(false);
  });

  it('tells products sold by weight', () => {
    const [listing] = parseSearchResults(page(searchCard({ measure: 'weight' })));
    expect(listing?.measure).toBe('weight');
  });

  it('decodes entities in names', () => {
    const [listing] = parseSearchResults(page(searchCard({ name: 'Сік &quot;Садочок&quot; 1л' })));
    expect(listing?.name).toBe('Сік "Садочок" 1л');
  });

  it('leaves out a card without a price', () => {
    expect(parseSearchResults(page(searchCard({ price: '' })))).toEqual([]);
  });

  it('finds nothing on a page without cards', () => {
    expect(parseSearchResults(page('<p>Нічого не знайдено</p>'))).toEqual([]);
  });
});

describe('parseProductPage', () => {
  it('reads the structured data, the heading for the name, and the cart ids', () => {
    expect(parseProductPage(productPage())).toEqual({
      name: 'Кефір 420г Галичина 2,5%',
      brand: 'Галичина',
      price: 3430,
      imageUrl:
        'https://src.zakaz.atbmarket.com/cache/photos/121899/catalog_product_main_121899.jpg',
      available: true,
      measure: 'unit',
      productId: '78118',
      shopId: '101332',
      itemId: '2690',
    });
  });

  it('reads stock from the offer', () => {
    expect(parseProductPage(productPage({ availability: 'OutOfStock' }))?.available).toBe(false);
  });

  it('reads a product the shop does not sell now as unavailable, without a price', () => {
    expect(parseProductPage(unsoldProductPage())).toEqual({
      name: 'Молоко 0,9 кг Молокія 2,5%',
      brand: 'Молокія',
      price: null,
      imageUrl: 'https://src.zakaz.atbmarket.com/cache/photos/96221/catalog_product_main_96221.jpg',
      available: false,
      measure: 'unit',
      productId: '125868',
      shopId: '101436',
      itemId: '3602',
    });
  });

  it('answers null for a page without a product', () => {
    expect(parseProductPage(page('<h1>Сторінку не знайдено</h1>'))).toBeNull();
  });
});

describe('the session pages', () => {
  it('reads the CSRF token the site’s scripts send', () => {
    expect(parseCsrfToken(page(''))).toBe('token-123==');
  });

  it('tells a signed-in page by the sign-in link it no longer offers', () => {
    expect(isSignedIn(page(''))).toBe(false);
    expect(isSignedIn(page('', true))).toBe(true);
  });

  it('reads ATB ID’s phone form, disabled and hidden fields told apart', () => {
    const [form] = parseForms(phoneForm());
    expect(form?.action).toBe('/auth/browser/interaction/JCSxs70Sl2ju81rKRZDXY/phone');
    expect(form?.method).toBe('post');
    expect(form?.fields).toEqual([
      expect.objectContaining({ name: 'code', value: '+38', disabled: true }),
      expect.objectContaining({ name: 'rawPhone', disabled: false, hidden: false, maxLength: 14 }),
      expect.objectContaining({ name: 'phone', disabled: false, hidden: true }),
      expect.objectContaining({ name: 'referrer', disabled: false, hidden: true }),
    ]);
  });

  it('reads what a sign-in page says', () => {
    expect(signInMessage(phoneForm())).toBe('Увійдіть за номером телефону');
    expect(signInMessage(codeForm(undefined, 'Невірний код'))).toBe('Невірний код');
  });
});

describe('decodeHtml', () => {
  it('decodes named and numeric entities and collapses spaces', () => {
    expect(decodeHtml(' Чай&nbsp;&#171;Ахмад&#187;  &amp;  &#x441;ахар ')).toBe(
      'Чай\u00A0«Ахмад» & сахар',
    );
  });
});

describe('parseCartTotals', () => {
  it('reads the minimum off the disabled order button, and what the cart holds', () => {
    expect(parseCartTotals(cartPage({ total: '10.90', minimum: '199' }))).toEqual({
      minimum: 19_900,
      inCart: 1090,
    });
  });

  it('falls back to ATB’s own minimum where the page states none, and to an empty cart', () => {
    expect(parseCartTotals(cartPage({ total: null, minimum: null }))).toEqual({
      minimum: ATB_DEFAULT_MINIMUM_ORDER,
      inCart: 0,
    });
  });
});
