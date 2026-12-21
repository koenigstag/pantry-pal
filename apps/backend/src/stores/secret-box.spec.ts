import { randomBytes } from 'node:crypto';

import type { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';

import { SecretBox } from './secret-box';

const box = (key = randomBytes(32)): SecretBox =>
  new SecretBox({ getOrThrow: () => key } as unknown as ConfigService);

describe('SecretBox', () => {
  it('opens what it sealed', () => {
    const secrets = box();
    const session = { cookies: [{ name: '_identity-shop', value: 'me' }] };
    expect(secrets.open(secrets.seal(session))).toEqual(session);
  });

  it('seals the same value differently each time', () => {
    const secrets = box();
    expect(secrets.seal('x')).not.toBe(secrets.seal('x'));
  });

  it('opens nothing sealed under another key', () => {
    expect(box().open(box().seal('x'))).toBeUndefined();
  });

  it('opens nothing altered', () => {
    const secrets = box();
    const [version, iv, tag, body = ''] = secrets.seal({ a: 1 }).split('.');
    const flipped = `${body.slice(0, -2)}${body.endsWith('A') ? 'B' : 'A'}${body.slice(-1)}`;
    expect(secrets.open([version, iv, tag, flipped].join('.'))).toBeUndefined();
    expect(secrets.open('not sealed')).toBeUndefined();
  });
});
