import type { PantryRequest } from '../common/request-context';

const MINUTE = 60_000;

/**
 * `@Throttle` options for routes that check a password on the way in: sign-up,
 * sign-in and dev sign-in. Per client address, since the caller is not known yet.
 */
export const CREDENTIAL_ATTEMPTS = { default: { limit: 10, ttl: MINUTE } };

/**
 * `@Throttle` options for changing a password, per account rather than per
 * address: guessing the current password with a copied access token gains
 * nothing from spreading requests over many addresses. `AccessGuard`, a global
 * guard, has set `request.user` by the time the throttler runs.
 */
export const PASSWORD_CHANGE_ATTEMPTS = {
  default: {
    limit: 5,
    ttl: MINUTE,
    getTracker: (request: object): string => {
      const { user, ip } = request as PantryRequest;
      return user === undefined ? `address:${ip ?? 'unknown'}` : `user:${user.id}`;
    },
  },
};

/**
 * `@Throttle` options for the text assistant's interpreting, per account: each
 * request costs a call to the model. Generous for someone dictating a shelf
 * line by line, and a ceiling on what a copied access token can spend.
 */
export const ASSISTANT_REQUESTS = {
  default: {
    limit: 10,
    ttl: MINUTE,
    getTracker: (request: object): string => {
      const { user, ip } = request as PantryRequest;
      return user === undefined ? `address:${ip ?? 'unknown'}` : `assistant:${user.id}`;
    },
  },
};

/**
 * `@Throttle` options for a test notification, per account: each one is a request
 * to a push service on the server's name. Enough for trying it out a few times.
 */
export const PUSH_TEST_REQUESTS = {
  default: {
    limit: 5,
    ttl: MINUTE,
    getTracker: (request: object): string => {
      const { user, ip } = request as PantryRequest;
      return user === undefined ? `address:${ip ?? 'unknown'}` : `push-test:${user.id}`;
    },
  },
};

/**
 * `@Throttle` options for importing recipes, per account: each import makes the
 * server fetch a page, which must not become a way to send it at a site in bulk.
 */
export const RECIPE_IMPORTS = {
  default: {
    limit: 20,
    ttl: MINUTE,
    getTracker: (request: object): string => {
      const { user, ip } = request as PantryRequest;
      return user === undefined ? `address:${ip ?? 'unknown'}` : `user:${user.id}`;
    },
  },
};

/**
 * `@Throttle` options for a store's catalog, searched and priced, per account:
 * each request is a call to the store on the server's name, and an order form
 * searches once per entry. Plenty for typing into a search box (the frontend
 * waits for a pause) and opening the form a few times.
 */
export const STORE_LOOKUPS = {
  default: {
    limit: 60,
    ttl: MINUTE,
    getTracker: (request: object): string => {
      const { user, ip } = request as PantryRequest;
      return user === undefined ? `address:${ip ?? 'unknown'}` : `store:${user.id}`;
    },
  },
};

/** `@Throttle` options for sending orders to a store, per account: a few a minute is more than anyone orders. */
export const STORE_ORDERS = {
  default: {
    limit: 10,
    ttl: MINUTE,
    getTracker: (request: object): string => {
      const { user, ip } = request as PantryRequest;
      return user === undefined ? `address:${ip ?? 'unknown'}` : `store-order:${user.id}`;
    },
  },
};

/**
 * `@Throttle` options for starting a sign-in at a store, per account: each one
 * makes the store text a code to a phone, which must not become a way to send
 * someone SMS in bulk on this server's name.
 */
export const STORE_SIGN_INS = {
  default: {
    limit: 5,
    ttl: 10 * MINUTE,
    getTracker: (request: object): string => {
      const { user, ip } = request as PantryRequest;
      return user === undefined ? `address:${ip ?? 'unknown'}` : `store-sign-in:${user.id}`;
    },
  },
};

/** `@Throttle` options for the code from a store's SMS, per account: enough for a few typos, not for guessing. */
export const STORE_SIGN_IN_CODES = {
  default: {
    limit: 10,
    ttl: 10 * MINUTE,
    getTracker: (request: object): string => {
      const { user, ip } = request as PantryRequest;
      return user === undefined ? `address:${ip ?? 'unknown'}` : `store-sign-in-code:${user.id}`;
    },
  },
};
