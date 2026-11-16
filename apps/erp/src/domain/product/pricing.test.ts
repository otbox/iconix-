import { describe, expect, it } from 'vitest';
import {
  calculateMarkupPercent,
  calculatePixPricing,
  calculatePriceFromMarkup,
  calculateProfit,
} from './pricing.js';

describe('calculatePixPricing', () => {
  it('sem desconto, o Pix custa o mesmo que o preço base', () => {
    expect(calculatePixPricing(2090, 0)).toEqual({
      pixPrice: 2090,
      pixDiscountAmount: 0,
    });
  });

  it('arredonda meio centavo para cima, como o backend', () => {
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

  it('o preço Pix mais o desconto sempre fecha no preço base', () => {
    for (const base of [1, 99, 1990, 2090, 123457]) {
      for (const percent of [0, 0.01, 3.33, 5, 12.5, 50, 99.99]) {
        const { pixPrice, pixDiscountAmount } = calculatePixPricing(
          base,
          percent,
        );
        expect(pixPrice + pixDiscountAmount).toBe(base);
      }
    }
  });
});

describe('markup', () => {
  it('é o lucro sobre o custo, em %', () => {
    // Custo 9,90 e preço 20,90: lucro 11,00, ou 111,11% do custo.
    expect(calculateMarkupPercent(990, 2090)).toBeCloseTo(111.1111, 3);
    expect(calculateMarkupPercent(1000, 1500)).toBe(50);
  });

  it('fica negativo quando se vende abaixo do custo', () => {
    expect(calculateMarkupPercent(1000, 800)).toBe(-20);
  });

  it('sem custo não há markup', () => {
    expect(calculateMarkupPercent(0, 1500)).toBeNull();
  });

  it('o preço final sai do custo com o markup, arredondado ao centavo', () => {
    expect(calculatePriceFromMarkup(1000, 50)).toBe(1500);
    expect(calculatePriceFromMarkup(990, 100)).toBe(1980);
    // 990 × 1,8555 = 1836,945
    expect(calculatePriceFromMarkup(990, 85.55)).toBe(1837);
  });

  it('o markup de um preço calculado volta ao que foi digitado', () => {
    for (const markup of [10, 25.5, 85.55, 120]) {
      const price = calculatePriceFromMarkup(990, markup);
      expect(calculateMarkupPercent(990, price)).toBeCloseTo(markup, 1);
    }
  });
});

describe('calculateProfit', () => {
  it('é o preço menos o custo', () => {
    expect(calculateProfit(990, 2090)).toBe(1100);
    expect(calculateProfit(1000, 800)).toBe(-200);
  });
});
