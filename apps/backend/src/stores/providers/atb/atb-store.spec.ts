import { STORE_ORDER_STATUS, type StoreProduct } from '@pantry-pal/shared';
import { describe, expect, it } from 'vitest';

import {
  StoreAccountRequiredError,
  StoreRejectedError,
  StoreUnreachableError,
  StoreWrongCodeError,
  type StoreAccountSession,
  type StoreRequestContext,
} from '../../store-provider';
import type { Fetch } from './atb-http';
import { AtbStoreProvider, findCodeForm, rawPhoneOf } from './atb-store';
import {
  cartPage,
  codeForm,
  page,
  phoneForm,
  productPage,
  unsoldProductPage,
  searchCard,
} from './atb.fixtures';

/*
 * ATB's site, faked: each route answers like the real one did, and every
 * request is kept, so the specs can read what the provider sent.
 */

interface Sent {
  method: string;
  url: URL;
  body: string;
  headers: Record<string, string>;
}

type Route = (sent: Sent) => Response;

function fakeAtb(routes: Record<string, Route>): { fetch: Fetch; sent: Sent[] } {
  const sent: Sent[] = [];
  const fetch: Fetch = (url, init) => {
    const request: Sent = {
      method: init.method ?? 'GET',
      url: new URL(url),
      body: typeof init.body === 'string' ? init.body : '',
      headers: init.headers as Record<string, string>,
    };
    sent.push(request);
    const route = routes[`${request.method} ${request.url.host}${request.url.pathname}`];
    return Promise.resolve(route?.(request) ?? new Response('Not found', { status: 404 }));
  };
  return { fetch, sent };
}

const html = (body: string, cookies: string[] = [], status = 200): Response =>
  new Response(body, {
    status,
    headers: [
      ['content-type', 'text/html'],
      ...cookies.map((c): [string, string] => ['set-cookie', c]),
    ],
  });

const redirect = (location: string, cookies: string[] = []): Response =>
  new Response(null, {
    status: 302,
    headers: [['location', location], ...cookies.map((c): [string, string] => ['set-cookie', c])],
  });

const json = (value: unknown): Response =>
  new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });

const context = (account: StoreAccountSession | null = null): StoreRequestContext => ({
  locale: 'uk-UA',
  signal: AbortSignal.timeout(5_000),
  account,
});

const signedInSession = (): StoreAccountSession => ({
  data: {
    cookies: [
      {
        name: '_identity-shop',
        value: 'me',
        domain: 'www.atbmarket.com',
        hostOnly: true,
        path: '/',
      },
    ],
  },
  changed: false,
});

const kefir: StoreProduct = {
  id: 'kefir-420g-galicina-25',
  name: 'Кефір 420г Галичина 2,5%',
  brand: 'Галичина',
  packageSize: '420\u00A0г',
  price: 3430,
  currency: 'UAH',
  imageUrl: null,
  url: null,
  available: true,
};

describe('rawPhoneOf', () => {
  it('formats the number as ATB ID’s phone field does while it is typed', () => {
    expect(rawPhoneOf('+380671234567')).toBe('(067) 123 4567');
  });
});

describe('findCodeForm', () => {
  it('passes over the phone form, whose code field is the disabled +38', () => {
    expect(findCodeForm(phoneForm())).toBeNull();
  });

  it('finds a field named for the code', () => {
    expect(findCodeForm(codeForm())?.codeFields).toEqual(['otp']);
  });

  it('finds a row of one-digit fields', () => {
    const digits = [1, 2, 3, 4]
      .map((n) => `<input type="tel" name="d${n}" maxlength="1">`)
      .join('');
    expect(findCodeForm(`<form action="/x" method="post">${digits}</form>`)?.codeFields).toEqual([
      'd1',
      'd2',
      'd3',
      'd4',
    ]);
  });
});

describe('AtbStoreProvider.search', () => {
  it('reads ATB’s search page as products, with the slug as their id', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/sch': () => html(page(searchCard() + searchCard({ slug: 'kefir-2' }))),
    });
    const provider = new AtbStoreProvider(atb.fetch);

    const products = await provider.search('кефір', 1, context());

    expect(products).toEqual([
      expect.objectContaining({
        id: 'kefir-420g-galicina-25',
        name: 'Кефір 420г Галичина 2,5%',
        price: 3430,
        currency: 'UAH',
        packageSize: '420\u00A0г',
        url: 'https://www.atbmarket.com/product/kefir-420g-galicina-25',
      }),
    ]);
    expect(atb.sent[0]?.url.searchParams.get('query')).toBe('кефір');
  });

  it('searches as the user, with their cookies, and hands back the ones ATB renewed', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/sch': () => html(page(searchCard(), true), ['_csrf-shop=new; path=/']),
    });
    const account = signedInSession();

    await new AtbStoreProvider(atb.fetch).search('кефір', 5, context(account));

    expect(atb.sent[0]?.headers.Cookie).toBe('_identity-shop=me');
    expect(account.changed).toBe(true);
    expect(JSON.stringify(account.data)).toContain('_csrf-shop');
  });

  it('uses ATB’s Russian pages for a reader of Russian', async () => {
    const atb = fakeAtb({ 'GET www.atbmarket.com/ru/sch': () => html(page(searchCard())) });
    const products = await new AtbStoreProvider(atb.fetch).search('кефир', 5, {
      ...context(),
      locale: 'ru-RU',
    });
    expect(products).toHaveLength(1);
  });

  it('calls Cloudflare’s browser check unreachable, rather than trying to pass it', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/sch': () =>
        new Response('<script src="/cdn-cgi/challenge-platform/x"></script>', {
          status: 403,
          headers: { 'cf-mitigated': 'challenge' },
        }),
    });
    await expect(new AtbStoreProvider(atb.fetch).search('кефір', 5, context())).rejects.toThrow(
      StoreUnreachableError,
    );
  });
});

describe('AtbStoreProvider.products', () => {
  it('prices products from their pages, leaving out pages that are gone', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/product/kefir-420g-galicina-25': () =>
        html(productPage({ price: '36.90', availability: 'OutOfStock' })),
    });
    const products = await new AtbStoreProvider(atb.fetch).products(
      ['kefir-420g-galicina-25', 'gone'],
      context(),
    );
    expect(products).toEqual([
      expect.objectContaining({ id: 'kefir-420g-galicina-25', price: 3690, available: false }),
    ]);
  });

  it('reads a product the user’s store does not sell now as unavailable', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/product/moloko-09-kg-molokia-25': () => html(unsoldProductPage(true)),
    });
    const products = await new AtbStoreProvider(atb.fetch).products(
      ['moloko-09-kg-molokia-25'],
      context(signedInSession()),
    );
    expect(products).toEqual([
      expect.objectContaining({
        id: 'moloko-09-kg-molokia-25',
        name: 'Молоко 0,9 кг Молокія 2,5%',
        price: 0,
        available: false,
      }),
    ]);
  });
});

describe('AtbStoreProvider sign-in', () => {
  /** ATB ID as it answered: the site's link, two hops to the phone form, then the code form. */
  function signInRoutes(onCode: Route): Record<string, Route> {
    return {
      'GET www.atbmarket.com/oidcauth': (sent) =>
        sent.url.searchParams.has('code')
          ? redirect('https://www.atbmarket.com/', ['_identity-shop=me; path=/; HttpOnly'])
          : redirect(
              'https://mobapp.atbmarket.com/auth/auth?client_id=browser&response_type=code',
              ['_csrf-shop=guest; path=/'],
            ),
      'GET mobapp.atbmarket.com/auth/auth': () =>
        redirect('/auth/browser/interaction/UID', ['_interaction=UID; path=/auth']),
      'GET mobapp.atbmarket.com/auth/browser/interaction/UID': () => html(phoneForm('UID')),
      'POST mobapp.atbmarket.com/auth/browser/interaction/UID/phone': () => html(codeForm('UID')),
      'POST mobapp.atbmarket.com/auth/browser/interaction/UID/login': onCode,
      'GET www.atbmarket.com/': () => html(page('', true)),
    };
  }

  const toSite = (): Response =>
    redirect('https://www.atbmarket.com/oidcauth?authclient=oidc&code=c0de&state=s');

  it('posts the phone as ATB ID’s form does, and keeps what the code form needs', async () => {
    const atb = fakeAtb(signInRoutes(toSite));
    const { pending } = await new AtbStoreProvider(atb.fetch).signIn.start(
      '+380671234567',
      context(),
    );

    const phonePost = atb.sent.find((sent) => sent.url.pathname.endsWith('/phone'));
    expect(Object.fromEntries(new URLSearchParams(phonePost?.body))).toEqual({
      rawPhone: '(067) 123 4567',
      phone: '+380671234567',
      referrer: 'https://www.atbmarket.com',
    });
    expect(phonePost?.headers.Cookie).toBe('_interaction=UID');
    expect(pending).toMatchObject({
      action: 'https://mobapp.atbmarket.com/auth/browser/interaction/UID/login',
      fields: { phone: '+380671234567' },
      codeFields: ['otp'],
    });
  });

  it('signs in with the code, following ATB ID back to the site, and keeps its cookies', async () => {
    const atb = fakeAtb(signInRoutes(toSite));
    const provider = new AtbStoreProvider(atb.fetch);
    const { pending } = await provider.signIn.start('+380671234567', context());

    const { session } = await provider.signIn.confirm(pending, '123456', context());

    const codePost = atb.sent.find((sent) => sent.url.pathname.endsWith('/login'));
    expect(Object.fromEntries(new URLSearchParams(codePost?.body))).toEqual({
      token: 't0k3n',
      phone: '+380671234567',
      counter: '1',
      referrer: 'https://www.atbmarket.com',
      otp: '123456',
    });
    expect(JSON.stringify(session)).toContain('_identity-shop');
  });

  it('says a code ATB did not take is wrong, keeping the sign-in', async () => {
    const atb = fakeAtb(signInRoutes(() => html(codeForm('UID', 'Невірний код'))));
    const provider = new AtbStoreProvider(atb.fetch);
    const { pending } = await provider.signIn.start('+380671234567', context());

    await expect(provider.signIn.confirm(pending, '000000', context())).rejects.toThrow(
      new StoreWrongCodeError('Невірний код'),
    );
  });

  it('passes on what ATB ID says when it sends no code', async () => {
    const atb = fakeAtb({
      ...signInRoutes(toSite),
      'POST mobapp.atbmarket.com/auth/browser/interaction/UID/phone': () =>
        html('<div id="login_h2_flash"><h2>Забагато спроб. Спробуйте пізніше</h2></div>'),
    });
    await expect(
      new AtbStoreProvider(atb.fetch).signIn.start('+380671234567', context()),
    ).rejects.toThrow(new StoreRejectedError('Забагато спроб. Спробуйте пізніше'));
  });

  it('never follows a redirect off ATB’s hosts', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/oidcauth': () => redirect('https://evil.example/steal'),
    });
    await expect(
      new AtbStoreProvider(atb.fetch).signIn.start('+380671234567', context()),
    ).rejects.toThrow(StoreUnreachableError);
    expect(atb.sent.map((sent) => sent.url.host)).toEqual(['www.atbmarket.com']);
  });
});

describe('AtbStoreProvider.orderMinimum', () => {
  it('reads the minimum and the cart’s total from the user’s cart page', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/shop/cart/index': () => html(cartPage({ total: '150.40' })),
    });
    const account = signedInSession();
    await expect(new AtbStoreProvider(atb.fetch).orderMinimum(context(account))).resolves.toEqual({
      amount: 19_900,
      inStoreCart: 15_040,
    });
    expect(atb.sent[0]?.headers.Cookie).toBe('_identity-shop=me');
  });
});

describe('AtbStoreProvider.placeOrder', () => {
  const order = {
    id: 'order-1',
    lines: [{ product: kefir, quantity: 2 }],
    total: 6860,
    comment: null,
    customerName: 'Anna',
  };

  it('needs the user’s account', async () => {
    await expect(
      new AtbStoreProvider(fakeAtb({}).fetch).placeOrder(order, context()),
    ).rejects.toThrow(StoreAccountRequiredError);
  });

  it('adds to what the cart holds, with the page’s ids and token, and leaves the order in the cart', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/shop/cart/wcart': () =>
        json({ imShopId: 101332, isDelivery: true, 7: { qty: 1, code: 78118 } }),
      'GET www.atbmarket.com/product/kefir-420g-galicina-25': () =>
        html(productPage({ signedIn: true })),
      'POST www.atbmarket.com/shop/cart/wquantity': () => json({ qty: 3, mes: 3 }),
    });

    const receipt = await new AtbStoreProvider(atb.fetch).placeOrder(
      order,
      context(signedInSession()),
    );

    const post = atb.sent.find((sent) => sent.method === 'POST');
    expect(JSON.parse(post?.body ?? '')).toEqual({
      quantity: '3',
      shopid: '101332',
      productid: '78118',
      itemid: '2690',
      src: '',
      measure: 0,
    });
    expect(post?.headers['X-CSRF-Token']).toBe('token-123==');
    expect(post?.headers['X-Requested-With']).toBe('XMLHttpRequest');
    expect(receipt).toEqual({
      status: STORE_ORDER_STATUS.InCart,
      externalId: null,
      externalUrl: 'https://www.atbmarket.com/shop/cart/index',
    });
  });

  it('asks for the account again when ATB has signed it out', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/shop/cart/wcart': () => json({}),
      'GET www.atbmarket.com/product/kefir-420g-galicina-25': () =>
        html(productPage({ signedIn: false })),
    });
    await expect(
      new AtbStoreProvider(atb.fetch).placeOrder(order, context(signedInSession())),
    ).rejects.toThrow(StoreAccountRequiredError);
    expect(atb.sent.some((sent) => sent.method === 'POST')).toBe(false);
  });

  it('says a product the user’s store does not sell now is out of stock, adding nothing', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/shop/cart/wcart': () => json({}),
      'GET www.atbmarket.com/product/kefir-420g-galicina-25': () => html(unsoldProductPage(true)),
    });
    await expect(
      new AtbStoreProvider(atb.fetch).placeOrder(order, context(signedInSession())),
    ).rejects.toThrow(/out of stock/);
    expect(atb.sent.some((sent) => sent.method === 'POST')).toBe(false);
  });

  it('refuses when the cart takes less than asked', async () => {
    const atb = fakeAtb({
      'GET www.atbmarket.com/shop/cart/wcart': () => json({}),
      'GET www.atbmarket.com/product/kefir-420g-galicina-25': () =>
        html(productPage({ signedIn: true })),
      'POST www.atbmarket.com/shop/cart/wquantity': () => json({ qty: 1, mes_limit_day: 1 }),
    });
    await expect(
      new AtbStoreProvider(atb.fetch).placeOrder(order, context(signedInSession())),
    ).rejects.toThrow(StoreRejectedError);
  });
});
