import { describe, expect, it } from 'vitest';
import { calculatePixPricing } from './pricing.util.js';

describe('calculatePixPricing', () => {
  it('sem desconto, o Pix custa o mesmo que o preço base', () => {
    expect(calculatePixPricing(2090, 0)).toEqual({
      pixPrice: 2090,
      pixDiscountAmount: 0,
    });
  });

  it('desconta o percentual do preço base', () => {
    expect(calculatePixPricing(2000, 10)).toEqual({
      pixPrice: 1800,
      pixDiscountAmount: 200,
    });
  });

  it('arredonda meio centavo para cima no preço Pix', () => {
    // 5% de 2090 = 104,5: o Pix fica em 1986 e o desconto em 104.
    expect(calculatePixPricing(2090, 5)).toEqual({
      pixPrice: 1986,
      pixDiscountAmount: 104,
    });
  });

  it('aceita duas casas decimais no percentual', () => {
    expect(calculatePixPricing(10000, 5.55)).toEqual({
      pixPrice: 9445,
      pixDiscountAmount: 555,
    });
  });

  it('no maior desconto, um preço baixo ainda deixa algo a cobrar', () => {
    expect(calculatePixPricing(10000, 99.99).pixPrice).toBe(1);
    // 1 centavo com 99,99% arredonda para zero: o serviço recusa.
    expect(calculatePixPricing(1, 99.99).pixPrice).toBe(0);
  });

  it('o preço Pix mais o desconto sempre fecha no preço base', () => {
    for (const basePrice of [1, 99, 1990, 2090, 123457]) {
      for (const percent of [0, 0.01, 3.33, 5, 12.5, 50, 99.99]) {
        const { pixPrice, pixDiscountAmount } = calculatePixPricing(
          basePrice,
          percent,
        );
        expect(pixPrice + pixDiscountAmount).toBe(basePrice);
        expect(pixPrice).toBeLessThanOrEqual(basePrice);
      }
    }
  });
});
