import { describe, expect, it } from 'vitest';

import { maskPhone } from './stores.service';

describe('maskPhone', () => {
  it('shows enough of the number for its owner to know it', () => {
    expect(maskPhone('+380671234567')).toBe('+380 •• ••• 45 67');
  });
});
