import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PICKUP_ADDRESS,
  getMapsUrl,
  resolvePickupAddress,
} from './storeInfo.js';

describe('resolvePickupAddress', () => {
  it('uses the configured address, without the surrounding spaces', () => {
    expect(resolvePickupAddress('  Rua das Flores, 123 - Centro  ')).toBe(
      'Rua das Flores, 123 - Centro',
    );
  });

  it.each([undefined, '', '   '])('falls back to the default for %j', (v) => {
    expect(resolvePickupAddress(v)).toBe(DEFAULT_PICKUP_ADDRESS);
  });
});

describe('getMapsUrl', () => {
  it('searches the encoded address on Google Maps', () => {
    expect(getMapsUrl('Rua A, 1 - Centro & Cia')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Rua%20A%2C%201%20-%20Centro%20%26%20Cia',
    );
  });
});
