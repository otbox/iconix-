import { describe, expect, it } from 'vitest';
import { formatPriceInCents } from './formatPrice.js';

// O Intl separa "R$" do valor com um espaço não separável (U+00A0).
function normalizeSpaces(text: string): string {
  return text.replace(/ /g, ' ');
}

describe('formatPriceInCents', () => {
  it.each([
    [4990, 'R$ 49,90'],
    [100000, 'R$ 1.000,00'],
    [5, 'R$ 0,05'],
    [0, 'R$ 0,00'],
  ])('formats %i cents as %s', (priceInCents, expected) => {
    expect(normalizeSpaces(formatPriceInCents(priceInCents))).toBe(expected);
  });
});
