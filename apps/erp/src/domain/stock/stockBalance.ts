import type { StockMovement } from './stock.types.js';

// Entrada, saída e valor ao custo de uma movimentação já gravada, como a
// "Lista de Movimentações" mostra (#180). O resumo do período ("Impacto no
// Balanço") vem pronto do backend, em GET /api/v1/stock/movements/impact.

type RecordedFacts = Pick<
  StockMovement,
  'previousStock' | 'resultingStock' | 'unitCost'
>;

/**
 * Unidades que a movimentação pôs (positivo) ou tirou (negativo) do estoque.
 * Vale para todo tipo: no inventário, é a diferença entre o contado e o que
 * o sistema tinha (contou 3 a menos: -3).
 */
export function getRecordedDelta(movement: RecordedFacts): number {
  return movement.resultingStock - movement.previousStock;
}

/**
 * Valor da movimentação ao custo, em centavos e sem sinal: quebra de 2 a
 * R$ 8,20 vale R$ 16,40. Null quando a movimentação não tem custo.
 */
export function getMovementValue(movement: RecordedFacts): number | null {
  if (movement.unitCost == null) return null;
  return Math.abs(getRecordedDelta(movement)) * movement.unitCost;
}

/** Entrada, saída ou nada (inventário que bateu). */
export type MovementFlow = 'in' | 'out' | 'none';

export function getMovementFlow(movement: RecordedFacts): MovementFlow {
  const delta = getRecordedDelta(movement);
  if (delta > 0) return 'in';
  if (delta < 0) return 'out';
  return 'none';
}

/** "AAAA-MM-DD" de N dias atrás até hoje, no fuso do navegador. */
export function getLastDaysPeriod(
  days: number,
  now: Date = new Date(),
): { from: string; to: string } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - (days - 1));
  return { from: toDateKey(start), to: toDateKey(now) };
}

function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
