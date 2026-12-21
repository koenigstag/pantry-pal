/*
 * The cookies of one browser-like session at a store's site: what its pages
 * set, sent back to the hosts they belong to. Kept as plain JSON so the
 * session can be stored (encrypted) between requests.
 *
 * Only what a store's own pages need: `Domain`, `Path`, `Expires` and
 * `Max-Age`. `Secure`, `HttpOnly` and `SameSite` change nothing for a client
 * that only ever speaks https to the store itself.
 */

export interface StoredCookie {
  name: string;
  value: string;
  /** Lowercase, without a leading dot. */
  domain: string;
  /** Set without `Domain`: sent to that exact host only. */
  hostOnly: boolean;
  path: string;
  /** Milliseconds since the epoch; none for a session cookie. */
  expiresAt?: number;
}

function defaultPath(url: URL): string {
  const path = url.pathname;
  const lastSlash = path.lastIndexOf('/');
  return lastSlash <= 0 ? '/' : path.slice(0, lastSlash);
}

function domainMatches(host: string, cookie: StoredCookie): boolean {
  return cookie.hostOnly
    ? host === cookie.domain
    : host === cookie.domain || host.endsWith(`.${cookie.domain}`);
}

function pathMatches(path: string, cookiePath: string): boolean {
  if (path === cookiePath) return true;
  if (!path.startsWith(cookiePath)) return false;
  return cookiePath.endsWith('/') || path[cookiePath.length] === '/';
}

/** One `Set-Cookie` header, as `url` answered with it; `undefined` for one to ignore. */
export function parseSetCookie(header: string, url: URL, now: number): StoredCookie | undefined {
  const [pair = '', ...attributes] = header.split(';');
  const equals = pair.indexOf('=');
  if (equals <= 0) return undefined;

  const cookie: StoredCookie = {
    name: pair.slice(0, equals).trim(),
    value: pair.slice(equals + 1).trim(),
    domain: url.hostname.toLowerCase(),
    hostOnly: true,
    path: defaultPath(url),
  };
  let maxAge: number | undefined;

  for (const attribute of attributes) {
    const at = attribute.indexOf('=');
    const key = (at === -1 ? attribute : attribute.slice(0, at)).trim().toLowerCase();
    const value = at === -1 ? '' : attribute.slice(at + 1).trim();

    if (key === 'domain' && value !== '') {
      const domain = value.replace(/^\./, '').toLowerCase();
      // A site may only set cookies for itself or a domain above it.
      if (cookie.domain !== domain && !cookie.domain.endsWith(`.${domain}`)) return undefined;
      cookie.domain = domain;
      cookie.hostOnly = false;
    } else if (key === 'path' && value.startsWith('/')) {
      cookie.path = value;
    } else if (key === 'max-age' && /^-?\d+$/.test(value)) {
      maxAge = Number(value);
    } else if (key === 'expires') {
      const time = Date.parse(value);
      if (!Number.isNaN(time)) cookie.expiresAt = time;
    }
  }
  // Max-Age wins over Expires.
  if (maxAge !== undefined) cookie.expiresAt = now + maxAge * 1000;
  return cookie;
}

/** A session's cookies: what the store set, sent back where they belong. */
export class CookieJar {
  private cookies: StoredCookie[];

  constructor(cookies: readonly StoredCookie[] = []) {
    this.cookies = [...cookies];
  }

  /** Takes the cookies a response set; one expired by it is removed. Answers whether anything changed. */
  store(setCookieHeaders: readonly string[], url: URL, now = Date.now()): boolean {
    let changed = false;
    for (const header of setCookieHeaders) {
      const cookie = parseSetCookie(header, url, now);
      if (cookie === undefined) continue;

      const index = this.cookies.findIndex(
        (held) =>
          held.name === cookie.name && held.domain === cookie.domain && held.path === cookie.path,
      );
      const held = index === -1 ? undefined : this.cookies[index];
      if (cookie.expiresAt !== undefined && cookie.expiresAt <= now) {
        if (index !== -1) {
          this.cookies.splice(index, 1);
          changed = true;
        }
        continue;
      }
      if (held?.value === cookie.value && held.expiresAt === cookie.expiresAt) continue;
      if (index === -1) this.cookies.push(cookie);
      else this.cookies[index] = cookie;
      changed = true;
    }
    return changed;
  }

  /** The `Cookie` header for a request to `url`, or `undefined` when none applies. */
  header(url: URL, now = Date.now()): string | undefined {
    const host = url.hostname.toLowerCase();
    const sent = this.cookies
      .filter(
        (cookie) =>
          (cookie.expiresAt === undefined || cookie.expiresAt > now) &&
          domainMatches(host, cookie) &&
          pathMatches(url.pathname, cookie.path),
      )
      // Longer paths first, as browsers send them.
      .toSorted((a, b) => b.path.length - a.path.length)
      .map((cookie) => `${cookie.name}=${cookie.value}`);
    return sent.length === 0 ? undefined : sent.join('; ');
  }

  /** The cookie's value, for the host it would be sent to. */
  get(name: string, url: URL): string | undefined {
    const host = url.hostname.toLowerCase();
    return this.cookies.find((cookie) => cookie.name === name && domainMatches(host, cookie))
      ?.value;
  }

  toJSON(): StoredCookie[] {
    return this.cookies.map((cookie) => ({ ...cookie }));
  }

  /** A jar from what `toJSON` gave; anything else makes an empty one. */
  static from(value: unknown): CookieJar {
    if (!Array.isArray(value)) return new CookieJar();
    return new CookieJar(
      value.filter(
        (cookie): cookie is StoredCookie =>
          typeof cookie === 'object' &&
          cookie !== null &&
          typeof (cookie as StoredCookie).name === 'string' &&
          typeof (cookie as StoredCookie).value === 'string' &&
          typeof (cookie as StoredCookie).domain === 'string' &&
          typeof (cookie as StoredCookie).path === 'string',
      ),
    );
  }
}
