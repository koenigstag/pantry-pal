import { describe, expect, it } from 'vitest';

import { CookieJar, parseSetCookie } from './cookie-jar';

const site = new URL('https://www.atbmarket.com/shop/cart/index');
const auth = new URL('https://mobapp.atbmarket.com/auth/browser/interaction/abc/phone');
const NOW = Date.UTC(2026, 11, 21, 12);

describe('parseSetCookie', () => {
  it('keeps a cookie set without Domain to its own host and the path above it', () => {
    expect(parseSetCookie('_sessionfront=abc; path=/; HttpOnly', site, NOW)).toEqual({
      name: '_sessionfront',
      value: 'abc',
      domain: 'www.atbmarket.com',
      hostOnly: true,
      path: '/',
    });
    expect(parseSetCookie('a=b', site, NOW)?.path).toBe('/shop/cart');
  });

  it('takes Domain for the site and every host under it', () => {
    expect(parseSetCookie('lang=uk; Domain=.atbmarket.com', auth, NOW)).toMatchObject({
      domain: 'atbmarket.com',
      hostOnly: false,
    });
  });

  it('refuses a Domain that is not the host’s own', () => {
    expect(parseSetCookie('x=1; Domain=example.com', site, NOW)).toBeUndefined();
  });

  it('prefers Max-Age to Expires', () => {
    const cookie = parseSetCookie(
      'x=1; Expires=Wed, 21 Oct 2015 07:28:00 GMT; Max-Age=60',
      site,
      NOW,
    );
    expect(cookie?.expiresAt).toBe(NOW + 60_000);
  });
});

describe('CookieJar', () => {
  it('sends each cookie only where it belongs', () => {
    const jar = new CookieJar();
    jar.store(['_sessionfront=site; path=/', 'lang=uk; Domain=atbmarket.com; path=/'], site, NOW);
    jar.store(['_interaction=auth; path=/auth'], auth, NOW);

    expect(jar.header(new URL('https://www.atbmarket.com/'), NOW)).toBe(
      '_sessionfront=site; lang=uk',
    );
    expect(jar.header(auth, NOW)).toBe('_interaction=auth; lang=uk');
    expect(jar.header(new URL('https://example.com/'), NOW)).toBeUndefined();
  });

  it('replaces a cookie set again, and forgets one set to expire', () => {
    const jar = new CookieJar();
    expect(jar.store(['a=1; path=/'], site, NOW)).toBe(true);
    expect(jar.store(['a=1; path=/'], site, NOW)).toBe(false);
    expect(jar.store(['a=2; path=/'], site, NOW)).toBe(true);
    expect(jar.header(site, NOW)).toBe('a=2');
    expect(jar.store(['a=; path=/; Max-Age=0'], site, NOW)).toBe(true);
    expect(jar.header(site, NOW)).toBeUndefined();
  });

  it('does not send a cookie past its expiry', () => {
    const jar = new CookieJar();
    jar.store(['a=1; path=/; Max-Age=10'], site, NOW);
    expect(jar.header(site, NOW + 5_000)).toBe('a=1');
    expect(jar.header(site, NOW + 20_000)).toBeUndefined();
  });

  it('survives being stored as JSON', () => {
    const jar = new CookieJar();
    jar.store(['a=1; path=/'], site, NOW);
    const restored = CookieJar.from(JSON.parse(JSON.stringify(jar.toJSON())));
    expect(restored.header(site, NOW)).toBe('a=1');
    expect(CookieJar.from('nonsense').header(site, NOW)).toBeUndefined();
  });
});
