import { describe, expect, it } from 'vitest';
import {
  getLastDaysPeriod,
  getMovementFlow,
  getMovementValue,
  getRecordedDelta,
} from './stockBalance.js';
import {
  getMovementDelta,
  getMovementOutcome,
  validateStockMovement,
} from './stockRules.js';

describe('movimentação gravada (#180)', () => {
  it('quebra de 2 com 5 un.: saída de 2 que vale R$ 16,40 ao custo de R$ 8,20', () => {
    const breakage = { previousStock: 5, resultingStock: 3, unitCost: 820 };
    expect(getRecordedDelta(breakage)).toBe(-2);
    expect(getMovementFlow(breakage)).toBe('out');
    expect(getMovementValue(breakage)).toBe(1640);
  });

  it('inventário que contou 3 a menos é saída de 3 ao custo', () => {
    const count = { previousStock: 37, resultingStock: 34, unitCost: 1000 };
    expect(getRecordedDelta(count)).toBe(-3);
    expect(getMovementFlow(count)).toBe('out');
    expect(getMovementValue(count)).toBe(3000);
  });

  it('compra de 10 a R$ 8,20 é entrada de R$ 82,00', () => {
    const purchase = { previousStock: 0, resultingStock: 10, unitCost: 820 };
    expect(getMovementFlow(purchase)).toBe('in');
    expect(getMovementValue(purchase)).toBe(8200);
  });

  it('sem custo, não há valor; inventário que bateu não é entrada nem saída', () => {
    expect(
      getMovementValue({ previousStock: 1, resultingStock: 0, unitCost: null }),
    ).toBeNull();
    expect(
      getMovementFlow({ previousStock: 4, resultingStock: 4, unitCost: 10 }),
    ).toBe('none');
  });

  it('período dos últimos 30 dias, com hoje', () => {
    expect(getLastDaysPeriod(30, new Date(2026, 9, 31, 15))).toEqual({
      from: '2026-10-02',
      to: '2026-10-31',
    });
  });
});

describe('tipos do painel (#180)', () => {
  it('quebra e devolução ao fornecedor tiram; o ajuste soma com "in"', () => {
    expect(getMovementDelta(5, 'breakage', 2)).toBe(-2);
    expect(getMovementDelta(5, 'supplier_return', 2)).toBe(-2);
    expect(getMovementDelta(5, 'adjustment', 2, 'in')).toBe(2);
    expect(getMovementDelta(5, 'adjustment', 2)).toBe(-2);
    expect(
      getMovementOutcome(
        { currentStock: 5, minStock: 1, idealStock: 10 },
        'breakage',
        2,
      ).resultingStock,
    ).toBe(3);
  });

  it('saída maior que o estoque é recusada; ajuste que soma, não', () => {
    expect(validateStockMovement(5, 'breakage', 6)).toBe('exceedsStock');
    expect(validateStockMovement(5, 'supplier_return', 6)).toBe('exceedsStock');
    expect(validateStockMovement(5, 'adjustment', 6, 'in')).toBeNull();
    expect(validateStockMovement(5, 'adjustment', 6, 'out')).toBe(
      'exceedsStock',
    );
  });
});
