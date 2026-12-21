import { StoreUnreachableError } from '../../store-provider';
import { CookieJar } from './cookie-jar';

/** ATB's shop. */
export const ATB_ORIGIN = 'https://www.atbmarket.com';

/**
 * The pages and endpoints ATB's own site uses, as a browser would. ATB offers
 * no API for this, so a request that does not look like the site's own is
 * likely to be turned away.
 */
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

/** Hops a sign-in takes, through ATB ID and back, with room to spare. */
const MAX_REDIRECTS = 10;

/** What a request came to, after following its redirects. */
export interface AtbResponse {
  /** Where the last hop landed. */
  url: URL;
  status: number;
  contentType: string;
  text: string;
}

/** The fetch this client uses; tests hand it a fake. */
export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Only ATB's own hosts: a redirect anywhere else is not followed, and nothing is sent there. */
function isAtbHost(url: URL): boolean {
  return (
    url.protocol === 'https:' &&
    (url.hostname === 'atbmarket.com' || url.hostname.endsWith('.atbmarket.com'))
  );
}

/** Cloudflare's browser check, which a server cannot pass and must not try to. */
function isChallenge(response: Response, text: string): boolean {
  return (
    (response.status === 403 || response.status === 503) &&
    (response.headers.get('cf-mitigated') === 'challenge' ||
      text.includes('challenge-platform') ||
      text.includes('cf-chl'))
  );
}

/**
 * One browser-like session at ATB: a cookie jar, and requests that follow
 * their redirects by hand so every hop's cookies are kept — the sign-in
 * crosses from `www.atbmarket.com` to ATB ID at `mobapp.atbmarket.com` and
 * back. Only ATB's hosts are ever called.
 *
 * Failures are the store's: no answer, a timeout or Cloudflare's check are
 * `StoreUnreachableError`; any status the caller did not expect is its to judge.
 */
export class AtbHttp {
  /** Whether a response set or changed a cookie: the stored session needs saving. */
  changed = false;

  constructor(
    readonly jar: CookieJar,
    private readonly signal: AbortSignal,
    private readonly fetcher: Fetch = fetch,
  ) {}

  get(url: string | URL, accept = 'text/html'): Promise<AtbResponse> {
    return this.send(new URL(url, ATB_ORIGIN), { method: 'GET', headers: { Accept: accept } });
  }

  /** A form, as the browser posts it; a redirect after it is followed with GET. */
  postForm(url: string | URL, fields: Readonly<Record<string, string>>): Promise<AtbResponse> {
    return this.send(new URL(url, ATB_ORIGIN), {
      method: 'POST',
      headers: {
        Accept: 'text/html',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(fields).toString(),
    });
  }

  /** What the site's own scripts send: JSON, as an XHR, with the page's CSRF token. */
  postJson(url: string | URL, body: unknown, csrfToken: string): Promise<AtbResponse> {
    return this.send(new URL(url, ATB_ORIGIN), {
      method: 'POST',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify(body),
    });
  }

  private async send(
    first: URL,
    init: { method: string; headers: Record<string, string>; body?: string },
  ): Promise<AtbResponse> {
    let url = first;
    let request = init;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!isAtbHost(url)) {
        throw new StoreUnreachableError(`ATB sent the request on to ${url.hostname}`);
      }
      const cookie = this.jar.header(url);
      let response: Response;
      try {
        // Each hop waits for the one before: that is what a redirect is.
        // oxlint-disable-next-line no-await-in-loop
        response = await this.fetcher(url.href, {
          method: request.method,
          body: request.body,
          redirect: 'manual',
          signal: this.signal,
          headers: {
            'User-Agent': USER_AGENT,
            'Accept-Language': 'uk-UA,uk;q=0.9,en;q=0.5',
            ...request.headers,
            ...(cookie === undefined ? {} : { Cookie: cookie }),
          },
        });
      } catch (error) {
        throw new StoreUnreachableError(
          this.signal.aborted ? 'ATB did not answer in time' : 'ATB could not be reached',
          { cause: error },
        );
      }

      if (this.jar.store(response.headers.getSetCookie(), url)) this.changed = true;

      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location !== null) {
        url = new URL(location, url);
        // 307 and 308 repeat the request as it was; the rest become a GET.
        if (response.status !== 307 && response.status !== 308) {
          request = { method: 'GET', headers: { Accept: 'text/html' } };
        }
        continue;
      }

      // oxlint-disable-next-line no-await-in-loop
      const text = await response.text();
      if (isChallenge(response, text)) {
        throw new StoreUnreachableError(
          'ATB asked for a browser check, which this server cannot pass',
        );
      }
      return {
        url,
        status: response.status,
        contentType: response.headers.get('content-type') ?? '',
        text,
      };
    }
    throw new StoreUnreachableError('ATB redirected the request too many times');
  }
}
