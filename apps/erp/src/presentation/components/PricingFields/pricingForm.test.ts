import { describe, expect, it } from 'vitest';
import {
  isPricingEdited,
  resolvePricing,
  toPricingState,
  toPricingValues,
  validatePricing,
  type PricingState,
} from './pricingForm.js';

function state(overrides: Partial<PricingState> = {}): PricingState {
  return { ...toPricingState(), ...overrides };
}

describe('toPricingState', () => {
  it('abre vazio no cadastro', () => {
    expect(toPricingState()).toEqual({
      costText: '',
      driver: 'price',
      priceText: '',
      markupText: '',
      pixEnabled: false,
      pixDiscountText: '',
    });
  });

  it('abre com os valores do produto, e o desconto ligado só se houver', () => {
    expect(
      toPricingState({
        costPrice: 990,
        basePrice: 2090,
        pixDiscountPercent: 5,
      }),
    ).toMatchObject({
      costText: '9,90',
      priceText: '20,90',
      pixEnabled: true,
      pixDiscountText: '5',
    });
    expect(
      toPricingState({ costPrice: 0, basePrice: 2090, pixDiscountPercent: 0 }),
    ).toMatchObject({ costText: '', pixEnabled: false, pixDiscountText: '' });
  });
});

describe('precificar o produto', () => {
  it('informando o preço final, calcula o markup', () => {
    const resolved = resolvePricing(
      state({ costText: '10,00', priceText: '15,00' }),
    );
    expect(resolved.baseCents).toBe(1500);
    expect(resolved.markupPercent).toBe(50);
    expect(resolved.markupText).toBe('50');
    expect(resolved.profit).toBe(500);
  });

  it('informando o markup, calcula o preço final', () => {
    const resolved = resolvePricing(
      state({ costText: '10,00', driver: 'markup', markupText: '50' }),
    );
    expect(resolved.baseCents).toBe(1500);
    expect(resolved.priceText).toBe('15,00');
    // O campo digitado não é reescrito.
    expect(resolved.markupText).toBe('50');
  });

  it('mudar o custo recalcula o markup quando o preço manda', () => {
    const resolved = resolvePricing(
      state({ costText: '12,50', priceText: '15,00' }),
    );
    expect(resolved.markupPercent).toBe(20);
  });

  it('mudar o custo recalcula o preço quando o markup manda', () => {
    const resolved = resolvePricing(
      state({ costText: '20,00', driver: 'markup', markupText: '50' }),
    );
    expect(resolved.priceText).toBe('30,00');
  });

  it('sem custo não há markup, e o preço não sai do markup', () => {
    expect(resolvePricing(state({ priceText: '15,00' })).markupText).toBe('');
    expect(
      resolvePricing(state({ driver: 'markup', markupText: '50' })).baseCents,
    ).toBeUndefined();
  });

  it('o markup fica negativo vendendo abaixo do custo', () => {
    const resolved = resolvePricing(
      state({ costText: '10,00', priceText: '8,00' }),
    );
    expect(resolved.markupText).toBe('-20');
    expect(resolved.profit).toBe(-200);
  });
});

describe('desconto no Pix', () => {
  const base = { costText: '9,90', priceText: '20,90' };

  it('desligado, o Pix custa o mesmo que o cartão', () => {
    const resolved = resolvePricing(
      state({ ...base, pixEnabled: false, pixDiscountText: '5' }),
    );
    expect(resolved.discountPercent).toBe(0);
    expect(resolved.pix).toEqual({ pixPrice: 2090, pixDiscountAmount: 0 });
  });

  it('ligado, calcula o preço Pix, o novo markup e o novo lucro', () => {
    const resolved = resolvePricing(
      state({ ...base, pixEnabled: true, pixDiscountText: '5' }),
    );
    expect(resolved.pix).toEqual({ pixPrice: 1986, pixDiscountAmount: 104 });
    expect(resolved.pixProfit).toBe(996);
    expect(resolved.pixMarkupPercent).toBeCloseTo(100.606, 2);
    // O lucro do cartão não muda com o desconto.
    expect(resolved.profit).toBe(1100);
  });

  it('o desconto acompanha o preço calculado pelo markup', () => {
    const resolved = resolvePricing(
      state({
        costText: '10,00',
        driver: 'markup',
        markupText: '100',
        pixEnabled: true,
        pixDiscountText: '10',
      }),
    );
    expect(resolved.baseCents).toBe(2000);
    expect(resolved.pix?.pixPrice).toBe(1800);
  });
});

describe('validatePricing', () => {
  it('aceita o preço e o custo opcional vazio', () => {
    expect(validatePricing(state({ priceText: '15,00' }))).toEqual({});
  });

  it('pede o preço', () => {
    expect(validatePricing(state()).basePrice).toBe(
      'Informe o preço no cartão (preço base)',
    );
  });

  it.each([
    ['0', 'O preço no cartão precisa ser maior que zero'],
    ['-5', 'O preço no cartão precisa ser maior que zero'],
    ['abc', 'Informe um preço no cartão válido, como 21,90'],
    ['99999999,00', 'O preço máximo é R$ 21.474.836,47'],
  ])('recusa o preço "%s"', (priceText, message) => {
    expect(validatePricing(state({ priceText })).basePrice).toBe(message);
  });

  it('recusa custo inválido ou negativo', () => {
    expect(
      validatePricing(state({ priceText: '15,00', costText: '-1' })).costPrice,
    ).toBe('O preço de custo não pode ser negativo');
    expect(
      validatePricing(state({ priceText: '15,00', costText: 'x' })).costPrice,
    ).toBe('Informe um preço de custo válido, como 12,50');
  });

  it('pelo markup, pede o markup e o custo', () => {
    expect(
      validatePricing(
        state({ costText: '10,00', driver: 'markup', markupText: '' }),
      ).markup,
    ).toBe('Informe o markup em porcentagem, como 85 ou 12,5');
    expect(
      validatePricing(state({ driver: 'markup', markupText: '50' })).markup,
    ).toBe('Informe o preço de custo para calcular o preço pelo markup');
  });

  it('com o desconto ligado, pede um desconto maior que zero e até 99,99%', () => {
    const on = { priceText: '15,00', pixEnabled: true };
    expect(
      validatePricing(state({ ...on, pixDiscountText: '' })).pixDiscountPercent,
    ).toBe('Informe o desconto do Pix em porcentagem, como 5 ou 7,5');
    expect(
      validatePricing(state({ ...on, pixDiscountText: '0' }))
        .pixDiscountPercent,
    ).toBe('O desconto do Pix precisa ser maior que zero');
    expect(
      validatePricing(state({ ...on, pixDiscountText: '100' }))
        .pixDiscountPercent,
    ).toBe('O desconto máximo do Pix é 99,99%');
    expect(validatePricing(state({ ...on, pixDiscountText: '5' }))).toEqual({});
  });

  it('recusa o desconto que deixa o Pix menor que 1 centavo', () => {
    expect(
      validatePricing(
        state({
          priceText: '0,01',
          pixEnabled: true,
          pixDiscountText: '99,99',
        }),
      ).pixDiscountPercent,
    ).toBe('Esse desconto deixa o preço Pix menor que R$ 0,01');
  });

  it('com o desconto desligado, o texto dele não conta', () => {
    expect(
      validatePricing(
        state({ priceText: '15,00', pixEnabled: false, pixDiscountText: 'x' }),
      ),
    ).toEqual({});
  });
});

describe('isPricingEdited', () => {
  const source = { costPrice: 990, basePrice: 2090, pixDiscountPercent: 5 };

  it('como abriu, não mudou', () => {
    expect(isPricingEdited(toPricingState(source), source)).toBe(false);
    expect(isPricingEdited(toPricingState())).toBe(false);
  });

  it('mudou o custo, o preço, o markup ou o desconto', () => {
    const open = toPricingState(source);
    expect(isPricingEdited({ ...open, costText: '10,00' }, source)).toBe(true);
    expect(isPricingEdited({ ...open, priceText: '21,00' }, source)).toBe(true);
    expect(
      isPricingEdited({ ...open, driver: 'markup', markupText: '10' }, source),
    ).toBe(true);
    expect(isPricingEdited({ ...open, pixEnabled: false }, source)).toBe(true);
    expect(isPricingEdited({ ...open, pixDiscountText: '6' }, source)).toBe(
      true,
    );
  });
});

describe('toPricingValues', () => {
  it('devolve os valores prontos para gravar', () => {
    expect(
      toPricingValues(
        state({
          costText: '9,90',
          priceText: '20,90',
          pixEnabled: true,
          pixDiscountText: '5',
        }),
      ),
    ).toEqual({ costPrice: 990, basePrice: 2090, pixDiscountPercent: 5 });
  });

  it('sem custo, grava zero; sem desconto, zero', () => {
    expect(toPricingValues(state({ priceText: '15,00' }))).toEqual({
      costPrice: 0,
      basePrice: 1500,
      pixDiscountPercent: 0,
    });
  });

  it('com campo inválido, não devolve nada', () => {
    expect(toPricingValues(state({ priceText: 'x' }))).toBeUndefined();
    expect(toPricingValues(state())).toBeUndefined();
  });
});
