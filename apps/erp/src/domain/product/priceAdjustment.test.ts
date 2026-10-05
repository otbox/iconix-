import { describe, expect, it } from 'vitest';
import { adjustPriceByPercent } from './priceAdjustment.js';

describe('adjustPriceByPercent', () => {
  it.each([
    [1990, 10, 'increase', 2189],
    [9990, 10, 'increase', 10989],
    [1590, 5.5, 'increase', 1677],
    [11990, 15, 'decrease', 10192],
    [1990, 50, 'decrease', 995],
  ] as const)(
    '%i centavos com %d%% (%s) dá %i',
    (cents, percent, direction, expected) => {
      expect(adjustPriceByPercent(cents, percent, direction)).toBe(expected);
    },
  );

  it('arredonda o meio centavo para cima, sem o erro do ponto flutuante', () => {
    // 15 × 0,7 dá 10,499999999999998 em JavaScript.
    expect(adjustPriceByPercent(15, 30, 'decrease')).toBe(11);
  });
});
