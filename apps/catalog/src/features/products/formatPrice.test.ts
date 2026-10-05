import { describe, expect, it } from 'vitest';
import {
  formatPriceInCents,
  getInstallmentPriceInCents,
} from './formatPrice.js';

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

describe('getInstallmentPriceInCents', () => {
  it.each([
    [6500, 2, 3250],
    [9999, 2, 5000],
    [10000, 3, 3334],
    [4990, 1, 4990],
  ])(
    'splits %i cents into %i installments of %i cents, rounding up',
    (priceInCents, installments, expected) => {
      expect(getInstallmentPriceInCents(priceInCents, installments)).toBe(
        expected,
      );
    },
  );

  it.each([0, -2, 1.5])('rejects %s installments', (installments) => {
    expect(() => getInstallmentPriceInCents(6500, installments)).toThrow(
      RangeError,
    );
  });
});
