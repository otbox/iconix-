import { describe, expect, it } from 'vitest';
import type { Product } from './product.types.js';
import {
  describePromotionStatus,
  previewPromotion,
  PROMOTION_FIXED_MESSAGE,
  PROMOTION_PERCENT_MESSAGE,
  PROMOTION_PERIOD_MESSAGE,
  PROMOTION_VALUE_REQUIRED_MESSAGE,
  regularPrices,
  storeToday,
  validatePromotion,
} from './promotion.js';

const PERIOD = { startsOn: '2026-11-18', endsOn: '2026-11-20' };

describe('validação da promoção (as regras do backend)', () => {
  it('aceita 20% de hoje até sexta num produto de R$ 100', () => {
    expect(
      validatePromotion({ type: 'percent', value: 20, ...PERIOD }, 10000, 0),
    ).toEqual({});
  });

  it('aceita desconto fixo abaixo do preço e o mesmo dia no início e no fim', () => {
    expect(
      validatePromotion(
        {
          type: 'fixed',
          value: 9999,
          startsOn: '2026-11-18',
          endsOn: '2026-11-18',
        },
        10000,
        0,
      ),
    ).toEqual({});
  });

  it('fim antes do início: erro no campo Fim, com a mensagem do backend', () => {
    expect(
      validatePromotion(
        {
          type: 'percent',
          value: 20,
          startsOn: '2026-11-20',
          endsOn: '2026-11-18',
        },
        10000,
        0,
      ),
    ).toEqual({ endsOn: PROMOTION_PERIOD_MESSAGE });
  });

  it('% fora de 1 a 99 ou quebrado, e desconto fixo que não fica abaixo do preço', () => {
    for (const value of [0, 100, 12.5]) {
      expect(
        validatePromotion({ type: 'percent', value, ...PERIOD }, 10000, 0)
          .value,
      ).toBe(PROMOTION_PERCENT_MESSAGE);
    }
    expect(
      validatePromotion({ type: 'fixed', value: 10000, ...PERIOD }, 10000, 0)
        .value,
    ).toBe(PROMOTION_FIXED_MESSAGE);
  });

  it('desconto vazio pede o valor', () => {
    expect(
      validatePromotion({ type: 'percent', value: null, ...PERIOD }, 10000, 0)
        .value,
    ).toBe(PROMOTION_VALUE_REQUIRED_MESSAGE);
  });
});

describe('prévia e preço normal', () => {
  it('20% de R$ 100: R$ 80 no cartão e no Pix sem desconto', () => {
    expect(previewPromotion(10000, 0, 'percent', 20)).toEqual({
      basePrice: 8000,
      pixPrice: 8000,
    });
  });

  it('o Pix é recalculado sobre o promocional com o mesmo desconto', () => {
    expect(previewPromotion(10000, 5, 'fixed', 1500)).toEqual({
      basePrice: 8500,
      pixPrice: 8075,
    });
  });

  it('em promoção, o preço normal é o originalPrice; fora dela, o basePrice', () => {
    const inPromotion = {
      basePrice: 8000,
      pixPrice: 7600,
      originalPrice: 10000,
      originalPixPrice: 9500,
    } as Product;
    expect(regularPrices(inPromotion)).toEqual({
      basePrice: 10000,
      pixPrice: 9500,
    });
    expect(
      regularPrices({ basePrice: 10000, pixPrice: 9500 } as Product),
    ).toEqual({ basePrice: 10000, pixPrice: 9500 });
  });

  it('o dia de hoje é o da loja, em São Paulo', () => {
    // 01:00 UTC do dia 19 ainda é dia 18 em São Paulo.
    expect(storeToday(new Date('2026-11-19T01:00:00Z'))).toBe('2026-11-18');
  });

  it('descreve a situação da promoção', () => {
    const base = { type: 'percent' as const, value: 20, ...PERIOD };
    expect(describePromotionStatus({ ...base, status: 'active' })).toBe(
      'Vigente até 20/11',
    );
    expect(describePromotionStatus({ ...base, status: 'scheduled' })).toBe(
      'Agendada: 18/11 a 20/11',
    );
    expect(describePromotionStatus({ ...base, status: 'expired' })).toBe(
      'Encerrada em 20/11',
    );
  });
});
