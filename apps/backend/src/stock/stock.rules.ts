import type {
  BalanceGroup,
  BalanceLine,
  StockBalanceImpact,
  StockMovementDirection,
  StockMovementType,
} from './stock.types.js';

// Mesmas regras de apps/erp/src/domain/stock/stockRules.ts (o backend não
// importa o domínio do ERP).

export type StockMovementProblem = 'invalidQuantity' | 'exceedsStock';

/** Quanto o estoque muda com a movimentação (negativo quando tira). */
export function getMovementDelta(
  currentStock: number,
  type: StockMovementType,
  quantity: number,
  direction?: StockMovementDirection | null,
): number {
  switch (type) {
    case 'purchase':
    case 'return':
    case 'initial':
      return quantity;
    case 'supplier_return':
    case 'breakage':
    case 'sale':
      return -quantity;
    case 'adjustment':
      // O ajuste soma ou tira; sem sentido, tira (como antes da #180).
      return direction === 'in' ? quantity : -quantity;
    case 'inventory':
      // No inventário a quantidade contada substitui o estoque.
      return quantity - currentStock;
  }
}

/**
 * Quantidade pequena demais, ou saída manual (ajuste que tira, quebra ou
 * devolução ao fornecedor) maior que o estoque.
 */
export function validateStockMovement(
  currentStock: number,
  type: StockMovementType,
  quantity: number,
  direction?: StockMovementDirection | null,
): StockMovementProblem | null {
  const smallest = type === 'inventory' ? 0 : 1;
  if (!Number.isInteger(quantity) || quantity < smallest) {
    return 'invalidQuantity';
  }
  // A venda pode deixar o estoque negativo (o PDV vende o que está no
  // balcão) e o inventário substitui o saldo: só as saídas manuais esbarram.
  const manualOutflow = type !== 'sale' && type !== 'inventory';
  const delta = getMovementDelta(currentStock, type, quantity, direction);
  if (manualOutflow && delta < 0 && quantity > currentStock) {
    return 'exceedsStock';
  }
  return null;
}

/**
 * Card do resumo em que a movimentação entra, pelo tipo e pelo quanto ela
 * mudou o estoque. Null quando não mexe no balanço (inventário que bateu).
 */
export function getBalanceGroup(
  type: StockMovementType,
  delta: number,
): BalanceGroup | null {
  if (delta === 0) return null;
  switch (type) {
    case 'purchase':
    case 'return':
    case 'initial':
      return 'entries';
    case 'breakage':
      return 'losses';
    case 'sale':
      return 'sales';
    case 'supplier_return':
      return 'supplierReturns';
    case 'adjustment':
    case 'inventory':
      return delta > 0 ? 'entries' : 'losses';
  }
}

/** Uma linha agregada do banco: as movimentações de um tipo num sentido. */
export interface BalanceRow {
  type: StockMovementType;
  direction: StockMovementDirection;
  count: number;
  units: number;
  /** Soma ao custo das que têm custo, em centavos. */
  value: number;
  withoutCost: number;
}

const emptyLine = (): BalanceLine => ({ count: 0, units: 0, value: 0 });

/** Junta as linhas por tipo nos cards do "Impacto no Balanço". */
export function toBalanceImpact(
  rows: readonly BalanceRow[],
  period: { from: string | null; to: string | null },
): StockBalanceImpact {
  const impact: StockBalanceImpact = {
    ...period,
    entries: emptyLine(),
    losses: emptyLine(),
    sales: emptyLine(),
    supplierReturns: emptyLine(),
    byType: [],
    withoutCost: 0,
  };
  for (const row of rows) {
    const group = getBalanceGroup(
      row.type,
      row.direction === 'in' ? row.units : -row.units,
    );
    if (!group || row.count === 0) continue;
    const line = impact[group];
    line.count += row.count;
    line.units += row.units;
    line.value += row.value;
    impact.withoutCost += row.withoutCost;
    impact.byType.push({
      type: row.type,
      direction: row.direction,
      group,
      count: row.count,
      units: row.units,
      value: row.value,
    });
  }
  // Os tipos que mais pesam primeiro.
  impact.byType.sort((a, b) => b.value - a.value || b.count - a.count);
  return impact;
}
