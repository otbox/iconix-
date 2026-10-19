import { describe, expect, it } from 'vitest';
import type { StockMovement } from './stock.types.js';
import {
  getBalanceGroup,
  getBalanceImpact,
  getMovementCategory,
  getMovementUnits,
  getMovementValue,
} from './stockBalance.js';

function movement(
  changes: Partial<StockMovement> & Pick<StockMovement, 'type' | 'quantity'>,
): StockMovement {
  return {
    id: 'mov',
    productId: 'cafe',
    date: '2026-10-05',
    createdAt: '2026-10-05T13:00:00.000Z',
    previousStock: 10,
    resultingStock: 10,
    unitCost: 820,
    ...changes,
  };
}

const costOf = (m: StockMovement) => m.unitCost ?? null;

describe('categoria e unidades da movimentação', () => {
  it('separa a devolução de cliente da devolução para o fornecedor', () => {
    expect(getMovementCategory({ type: 'return', direction: 'in' })).toBe(
      'customerReturn',
    );
    expect(getMovementCategory({ type: 'return' })).toBe('customerReturn');
    expect(getMovementCategory({ type: 'return', direction: 'out' })).toBe(
      'supplierReturn',
    );
    expect(getMovementCategory({ type: 'breakage' })).toBe('breakage');
  });

  it('a quebra de 2 un. sai do estoque e vale R$ 16,40 ao custo de R$ 8,20', () => {
    const breakage = movement({ type: 'breakage', quantity: 2 });
    expect(getMovementUnits(breakage)).toBe(-2);
    expect(getMovementValue(breakage, 820)).toBe(-1640);
    expect(getBalanceGroup(breakage)).toBe('losses');
  });

  it('o inventário que contou 3 a menos é saída de 3, e o que contou a mais, entrada', () => {
    const shortage = movement({
      type: 'inventory',
      quantity: 34,
      previousStock: 37,
    });
    expect(getMovementUnits(shortage)).toBe(-3);
    expect(getBalanceGroup(shortage)).toBe('losses');

    const surplus = movement({ type: 'inventory', quantity: 12 });
    expect(getMovementUnits(surplus)).toBe(2);
    expect(getBalanceGroup(surplus)).toBe('entries');

    // Sem diferença, não mexe no balanço.
    expect(getBalanceGroup(movement({ type: 'inventory', quantity: 10 }))).toBe(
      null,
    );
  });

  it('o ajuste conta como entrada ou perda conforme o sentido', () => {
    expect(getBalanceGroup(movement({ type: 'adjustment', quantity: 1 }))).toBe(
      'losses',
    );
    expect(
      getBalanceGroup(
        movement({ type: 'adjustment', quantity: 1, direction: 'in' }),
      ),
    ).toBe('entries');
  });

  it('sem custo, não há valor', () => {
    expect(
      getMovementValue(movement({ type: 'purchase', quantity: 1 }), null),
    ).toBeNull();
  });
});

describe('impacto no balanço', () => {
  it('compra de 10 un. a R$ 8,20 e quebra de 2: entrada de R$ 82,00 e perda de R$ 16,40', () => {
    const impact = getBalanceImpact(
      [
        movement({ type: 'purchase', quantity: 10, invoiceNumber: '4412' }),
        movement({ type: 'breakage', quantity: 2 }),
      ],
      costOf,
    );

    expect(impact.entries).toEqual({
      value: 8200,
      count: 1,
      invoicedPurchases: 1,
    });
    expect(impact.losses).toEqual({ value: 1640, count: 1 });
    expect(impact.net).toBe(8200 - 1640);
  });

  it('separa vendas e devoluções ao fornecedor, que entram só no saldo', () => {
    const impact = getBalanceImpact(
      [
        movement({ type: 'sale', quantity: 3 }),
        movement({ type: 'return', quantity: 1, direction: 'out' }),
        movement({ type: 'return', quantity: 1 }),
      ],
      costOf,
    );

    expect(impact.sales).toEqual({ value: 2460, count: 1 });
    expect(impact.supplierReturns).toEqual({ value: 820, count: 1 });
    // A devolução de cliente é entrada, mas não é compra.
    expect(impact.entries).toEqual({
      value: 820,
      count: 1,
      invoicedPurchases: 0,
    });
    expect(impact.losses).toEqual({ value: 0, count: 0 });
    expect(impact.net).toBe(-2460 - 820 + 820);
  });

  it('conta a movimentação sem custo, mas deixa o valor de fora', () => {
    const impact = getBalanceImpact(
      [movement({ type: 'breakage', quantity: 2, unitCost: null })],
      costOf,
    );

    expect(impact.losses).toEqual({ value: 0, count: 1 });
    expect(impact.withoutCost).toBe(1);
  });
});
