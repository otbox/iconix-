import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MOVEMENT_FILTERS,
  describePeriodRange,
  getPeriodStart,
  hasActiveMovementFilters,
} from './movementList.js';

/** Segunda-feira, 05/10/2026, 15:00. */
const NOW = new Date(2026, 9, 5, 15, 0);

describe('período das movimentações', () => {
  it('conta hoje nos últimos 7 e 30 dias', () => {
    expect(getPeriodStart('today', NOW)).toBe('2026-10-05');
    expect(getPeriodStart('7d', NOW)).toBe('2026-09-29');
    expect(getPeriodStart('30d', NOW)).toBe('2026-09-06');
    expect(getPeriodStart('month', NOW)).toBe('2026-10-01');
    expect(getPeriodStart('all', NOW)).toBeNull();
  });

  it('escreve o intervalo ao lado do período', () => {
    expect(describePeriodRange('30d', NOW)).toBe('06/09/2026 a 05/10/2026');
    expect(describePeriodRange('today', NOW)).toBe('05/10/2026');
    expect(describePeriodRange('all', NOW)).toBeNull();
  });

  it('abre em "Últimos 30 dias", sem filtro ativo', () => {
    expect(DEFAULT_MOVEMENT_FILTERS.period).toBe('30d');
    expect(hasActiveMovementFilters(DEFAULT_MOVEMENT_FILTERS)).toBe(false);
    expect(
      hasActiveMovementFilters({ ...DEFAULT_MOVEMENT_FILTERS, search: 'café' }),
    ).toBe(true);
    expect(
      hasActiveMovementFilters({ ...DEFAULT_MOVEMENT_FILTERS, period: 'all' }),
    ).toBe(true);
  });
});
