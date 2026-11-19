import { describe, expect, it } from 'vitest';
import {
  getBalanceGroup,
  getMovementDelta,
  toBalanceImpact,
  validateStockMovement,
  type BalanceRow,
} from './stock.rules.js';

describe('getMovementDelta', () => {
  it('soma em compra e devolução, tira em ajuste', () => {
    expect(getMovementDelta(4, 'purchase', 56)).toBe(56);
    expect(getMovementDelta(4, 'return', 2)).toBe(2);
    expect(getMovementDelta(4, 'adjustment', 3)).toBe(-3);
  });

  it('no inventário, a quantidade contada substitui o estoque', () => {
    expect(getMovementDelta(4, 'inventory', 10)).toBe(6);
    expect(getMovementDelta(4, 'inventory', 0)).toBe(-4);
  });
});

describe('validateStockMovement', () => {
  it('recusa quantidade zero fora do inventário', () => {
    expect(validateStockMovement(4, 'purchase', 0)).toBe('invalidQuantity');
    expect(validateStockMovement(4, 'adjustment', 0)).toBe('invalidQuantity');
  });

  it('aceita zero no inventário', () => {
    expect(validateStockMovement(4, 'inventory', 0)).toBeNull();
  });

  it('recusa quantidade decimal ou negativa', () => {
    expect(validateStockMovement(4, 'purchase', 1.5)).toBe('invalidQuantity');
    expect(validateStockMovement(4, 'return', -1)).toBe('invalidQuantity');
  });

  it('recusa ajuste maior que o estoque', () => {
    expect(validateStockMovement(4, 'adjustment', 5)).toBe('exceedsStock');
    expect(validateStockMovement(4, 'adjustment', 4)).toBeNull();
  });

  it('deixa o estoque negativo (vendas) recusar qualquer ajuste', () => {
    expect(validateStockMovement(-2, 'adjustment', 1)).toBe('exceedsStock');
  });
});

describe('tipos da #180', () => {
  it('quebra e devolução ao fornecedor tiram; ajuste soma com "in"', () => {
    expect(getMovementDelta(5, 'breakage', 2)).toBe(-2);
    expect(getMovementDelta(5, 'supplier_return', 2)).toBe(-2);
    expect(getMovementDelta(5, 'adjustment', 2, 'in')).toBe(2);
    expect(getMovementDelta(5, 'adjustment', 2, 'out')).toBe(-2);
  });

  it('quebra maior que o estoque é recusada; ajuste que soma, não', () => {
    expect(validateStockMovement(5, 'breakage', 6)).toBe('exceedsStock');
    expect(validateStockMovement(5, 'supplier_return', 6)).toBe('exceedsStock');
    expect(validateStockMovement(5, 'adjustment', 50, 'in')).toBeNull();
  });

  it('inventário que contou 3 a menos é perda; que bateu, fora do balanço', () => {
    expect(getBalanceGroup('inventory', -3)).toBe('losses');
    expect(getBalanceGroup('inventory', 2)).toBe('entries');
    expect(getBalanceGroup('inventory', 0)).toBeNull();
    expect(getBalanceGroup('adjustment', 1)).toBe('entries');
    expect(getBalanceGroup('return', 1)).toBe('entries');
    expect(getBalanceGroup('supplier_return', -1)).toBe('supplierReturns');
  });
});

describe('toBalanceImpact', () => {
  const period = { from: '2026-10-01', to: '2026-10-31' };
  const row = (
    r: Partial<BalanceRow> & Pick<BalanceRow, 'type'>,
  ): BalanceRow => ({
    direction: 'out',
    count: 1,
    units: 0,
    value: 0,
    withoutCost: 0,
    ...r,
  });

  it('compra de 10 a R$ 8,20 e quebra de 2: entrada R$ 82,00 e perda R$ 16,40', () => {
    const impact = toBalanceImpact(
      [
        row({ type: 'purchase', direction: 'in', units: 10, value: 8200 }),
        row({ type: 'breakage', units: 2, value: 1640 }),
      ],
      period,
    );

    expect(impact.entries).toEqual({ count: 1, units: 10, value: 8200 });
    expect(impact.losses).toEqual({ count: 1, units: 2, value: 1640 });
    expect(impact.from).toBe('2026-10-01');
    expect(impact.byType.map((line) => line.type)).toEqual([
      'purchase',
      'breakage',
    ]);
  });

  it('inventário que contou 3 a menos entra nas perdas ao custo', () => {
    const impact = toBalanceImpact(
      [row({ type: 'inventory', units: 3, value: 2460 })],
      period,
    );

    expect(impact.losses).toEqual({ count: 1, units: 3, value: 2460 });
    expect(impact.entries.count).toBe(0);
  });

  it('separa vendas e devoluções ao fornecedor e conta as sem custo', () => {
    const impact = toBalanceImpact(
      [
        row({ type: 'sale', count: 3, units: 4, value: 1000, withoutCost: 1 }),
        row({ type: 'supplier_return', units: 1, value: 820 }),
      ],
      period,
    );

    expect(impact.sales).toEqual({ count: 3, units: 4, value: 1000 });
    expect(impact.supplierReturns).toEqual({ count: 1, units: 1, value: 820 });
    expect(impact.withoutCost).toBe(1);
  });

  it('período sem movimentações dá tudo zerado', () => {
    const impact = toBalanceImpact([], { from: null, to: null });

    expect(impact.entries).toEqual({ count: 0, units: 0, value: 0 });
    expect(impact.byType).toEqual([]);
  });
});
