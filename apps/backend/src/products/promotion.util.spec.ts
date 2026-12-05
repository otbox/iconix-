import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  assertPromotionFitsPrice,
  assertValidPromotion,
  calculateEffectivePricing,
  getPromotionStatus,
  PROMOTION_FIXED_MESSAGE,
  PROMOTION_PERCENT_MESSAGE,
  PROMOTION_PERIOD_MESSAGE,
  type Promotion,
  type PromotionColumns,
} from './promotion.util.js';

// Horário de São Paulo (UTC−3) escrito por extenso, para o teste não
// depender do fuso da máquina.
const at = (isoWithOffset: string) => new Date(isoWithOffset);

const TWENTY_PERCENT: Promotion = {
  type: 'percent',
  value: 20,
  startsOn: '2026-11-01',
  endsOn: '2026-11-10',
};

function productWith(
  promotion: Promotion | null,
  basePrice = 10000,
  pixDiscountPercent = 0,
): PromotionColumns & { basePrice: number; pixDiscountPercent: number } {
  return {
    basePrice,
    pixDiscountPercent,
    promotionType: promotion?.type ?? null,
    promotionValue: promotion?.value ?? null,
    promotionStartsOn: promotion?.startsOn ?? null,
    promotionEndsOn: promotion?.endsOn ?? null,
  };
}

describe('calculateEffectivePricing', () => {
  it('20% de 01/11 a 10/11 num produto de R$ 100: em 05/11 vale R$ 80 e o original R$ 100', () => {
    expect(
      calculateEffectivePricing(
        productWith(TWENTY_PERCENT),
        at('2026-11-05T12:00:00-03:00'),
      ),
    ).toEqual({
      basePrice: 8000,
      pixPrice: 8000,
      pixDiscountAmount: 0,
      originalPrice: 10000,
      originalPixPrice: 10000,
      promotionEndsAt: '2026-11-11T02:59:59.999Z',
    });
  });

  it('em 11/11 volta a R$ 100, sem originalPrice nem fim', () => {
    expect(
      calculateEffectivePricing(
        productWith(TWENTY_PERCENT),
        at('2026-11-11T00:00:00-03:00'),
      ),
    ).toEqual({
      basePrice: 10000,
      pixPrice: 10000,
      pixDiscountAmount: 0,
      originalPrice: null,
      originalPixPrice: null,
      promotionEndsAt: null,
    });
  });

  it('vale o primeiro e o último dia inteiros, no horário de São Paulo', () => {
    const product = productWith(TWENTY_PERCENT);
    // 01/11 00:00 em São Paulo é 03:00 UTC; 10/11 23:59 é 11/11 02:59 UTC.
    expect(
      calculateEffectivePricing(product, at('2026-11-01T00:00:00-03:00'))
        .basePrice,
    ).toBe(8000);
    expect(
      calculateEffectivePricing(product, at('2026-11-10T23:59:00-03:00'))
        .basePrice,
    ).toBe(8000);
    expect(
      calculateEffectivePricing(product, at('2026-10-31T23:59:00-03:00'))
        .basePrice,
    ).toBe(10000);
  });

  it('recalcula o Pix sobre o promocional com o mesmo desconto do Pix', () => {
    const pricing = calculateEffectivePricing(
      productWith(TWENTY_PERCENT, 10000, 5),
      at('2026-11-05T12:00:00-03:00'),
    );
    expect(pricing).toMatchObject({
      basePrice: 8000,
      pixPrice: 7600,
      pixDiscountAmount: 400,
      originalPrice: 10000,
      originalPixPrice: 9500,
    });
  });

  it('desconto fixo tira os centavos do preço base', () => {
    const pricing = calculateEffectivePricing(
      productWith({ ...TWENTY_PERCENT, type: 'fixed', value: 1550 }),
      at('2026-11-05T12:00:00-03:00'),
    );
    expect(pricing.basePrice).toBe(8450);
  });

  it('sem promoção, os preços normais', () => {
    expect(calculateEffectivePricing(productWith(null, 2090, 5))).toMatchObject(
      {
        basePrice: 2090,
        pixPrice: 1986,
        originalPrice: null,
        promotionEndsAt: null,
      },
    );
  });
});

describe('getPromotionStatus', () => {
  it('agendada antes do início, vigente no período e encerrada depois', () => {
    expect(
      getPromotionStatus(TWENTY_PERCENT, at('2026-10-30T12:00:00-03:00')),
    ).toBe('scheduled');
    expect(
      getPromotionStatus(TWENTY_PERCENT, at('2026-11-10T12:00:00-03:00')),
    ).toBe('active');
    expect(
      getPromotionStatus(TWENTY_PERCENT, at('2026-11-11T12:00:00-03:00')),
    ).toBe('expired');
  });
});

describe('assertValidPromotion', () => {
  function rejection(promotion: Promotion, basePrice = 10000): string | null {
    try {
      assertValidPromotion(promotion, basePrice, 0);
      return null;
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      return (error as BadRequestException).message;
    }
  }

  it('aceita % de 1 a 99 e o mesmo dia no início e no fim', () => {
    expect(rejection({ ...TWENTY_PERCENT, value: 1 })).toBeNull();
    expect(rejection({ ...TWENTY_PERCENT, value: 99 })).toBeNull();
    expect(
      rejection({ ...TWENTY_PERCENT, endsOn: TWENTY_PERCENT.startsOn }),
    ).toBeNull();
  });

  it('recusa % fora de 1 a 99', () => {
    expect(rejection({ ...TWENTY_PERCENT, value: 0 })).toBe(
      PROMOTION_PERCENT_MESSAGE,
    );
    expect(rejection({ ...TWENTY_PERCENT, value: 100 })).toBe(
      PROMOTION_PERCENT_MESSAGE,
    );
  });

  it('recusa desconto fixo igual ou maior que o preço', () => {
    const fixed = { ...TWENTY_PERCENT, type: 'fixed' as const };
    expect(rejection({ ...fixed, value: 9999 })).toBeNull();
    expect(rejection({ ...fixed, value: 10000 })).toBe(PROMOTION_FIXED_MESSAGE);
    expect(rejection({ ...fixed, value: 15000 })).toBe(PROMOTION_FIXED_MESSAGE);
  });

  it('recusa fim antes do início', () => {
    expect(
      rejection({
        ...TWENTY_PERCENT,
        startsOn: '2026-11-10',
        endsOn: '2026-11-01',
      }),
    ).toBe(PROMOTION_PERIOD_MESSAGE);
  });
});

describe('assertPromotionFitsPrice', () => {
  const fixed: Promotion = { ...TWENTY_PERCENT, type: 'fixed', value: 2000 };

  it('recusa um preço novo em que o desconto fixo vigente não cabe', () => {
    expect(() =>
      assertPromotionFitsPrice(
        productWith(fixed),
        1500,
        0,
        at('2026-11-05T12:00:00-03:00'),
      ),
    ).toThrow(PROMOTION_FIXED_MESSAGE);
  });

  it('ignora a promoção já encerrada', () => {
    expect(() =>
      assertPromotionFitsPrice(
        productWith(fixed),
        1500,
        0,
        at('2026-11-20T12:00:00-03:00'),
      ),
    ).not.toThrow();
  });
});
