import { describe, expect, it } from 'vitest';
import { getProductPromotion } from './promotion.js';
import type { CatalogProduct } from './types.js';

// Produto de R$ 100 no cartão e R$ 95 no Pix; em promoção de 20% até 10/11,
// o backend manda R$ 80 e R$ 76, com os normais em originalPrice e
// originalPixPrice.
const product: CatalogProduct = {
  id: 'f3b1c2d4-0000-4000-8000-000000000001',
  code: 'Y5ZQC',
  name: 'Caixinha de Som BT',
  category: 'Eletrônicos',
  collection: null,
  highlights: [],
  pixPrice: 9500,
  basePrice: 10000,
  description: null,
  imageUrl: null,
  images: [],
  isAvailable: true,
};

const onSale: CatalogProduct = {
  ...product,
  pixPrice: 7600,
  basePrice: 8000,
  originalPrice: 10000,
  originalPixPrice: 9500,
  promotionEndsAt: '2026-11-11T02:59:59.999Z',
};

describe('getProductPromotion', () => {
  it('reads the regular price, the savings, the discount and the last day', () => {
    expect(getProductPromotion(onSale)).toEqual({
      originalPixPriceInCents: 9500,
      savingsInCents: 1900,
      discountPercent: 20,
      validUntil: '10/11',
    });
  });

  it('shows the last day in the store time zone, not the UTC one', () => {
    // 02:59 UTC do dia 11 ainda é dia 10 em São Paulo.
    expect(getProductPromotion(onSale)?.validUntil).toBe('10/11');
  });

  it('falls back to the card price when the regular Pix price is missing', () => {
    const promotion = getProductPromotion({
      ...onSale,
      originalPixPrice: undefined,
    });

    expect(promotion?.originalPixPriceInCents).toBe(10000);
    expect(promotion?.savingsInCents).toBe(2400);
  });

  it('gives no promotion when the backend sends none (ended or never had)', () => {
    expect(getProductPromotion(product)).toBeNull();
    expect(
      getProductPromotion({
        ...product,
        originalPrice: null,
        originalPixPrice: null,
        promotionEndsAt: null,
      }),
    ).toBeNull();
  });

  it('ignores an incomplete or inconsistent promotion', () => {
    expect(
      getProductPromotion({ ...onSale, promotionEndsAt: null }),
    ).toBeNull();
    expect(
      getProductPromotion({ ...onSale, promotionEndsAt: 'amanhã' }),
    ).toBeNull();
    // "De" igual ou menor que o "por" não é promoção.
    expect(
      getProductPromotion({ ...onSale, originalPixPrice: 7600 }),
    ).toBeNull();
  });
});
