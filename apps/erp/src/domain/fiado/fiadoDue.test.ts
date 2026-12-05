import { describe, expect, it } from 'vitest';
import type { Fiado } from './fiado.types.js';
import { hasDueFiados, summarizeDueFiados } from './fiadoDue.js';

function fiado(overrides: Partial<Fiado>): Fiado {
  return {
    id: 'f',
    customerName: 'Dona Maria',
    amount: 1000,
    dueDate: '2026-11-18',
    note: null,
    status: 'pending',
    paidAt: null,
    createdAt: '2026-11-10T12:00:00.000Z',
    dueToday: false,
    overdue: false,
    ...overrides,
  };
}

describe('summarizeDueFiados', () => {
  it('conta e soma os que vencem hoje e os atrasados', () => {
    const summary = summarizeDueFiados([
      fiado({ amount: 1000, dueToday: true }),
      fiado({ amount: 2500, dueToday: true }),
      fiado({ amount: 700, overdue: true }),
      fiado({ amount: 9900 }),
    ]);

    expect(summary).toEqual({
      dueTodayCount: 2,
      dueTodayAmount: 3500,
      overdueCount: 1,
      overdueAmount: 700,
    });
    expect(hasDueFiados(summary)).toBe(true);
  });

  it('ignora os pagos', () => {
    const summary = summarizeDueFiados([
      fiado({ status: 'paid', overdue: true }),
    ]);

    expect(summary.overdueCount).toBe(0);
    expect(hasDueFiados(summary)).toBe(false);
  });

  it('sem fiados, nada pede atenção', () => {
    expect(hasDueFiados(summarizeDueFiados([]))).toBe(false);
  });
});
