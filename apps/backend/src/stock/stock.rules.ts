import type { StockMovementType } from './stock.types.js';

// Mesmas regras de apps/erp/src/domain/stock/stockRules.ts (o backend não
// importa o domínio do ERP).

export type StockMovementProblem = 'invalidQuantity' | 'exceedsStock';

/** Quantidade pequena demais ou ajuste maior que o estoque. */
export function validateStockMovement(
  currentStock: number,
  type: StockMovementType,
  quantity: number,
): StockMovementProblem | null {
  const smallest = type === 'inventory' ? 0 : 1;
  if (!Number.isInteger(quantity) || quantity < smallest) {
    return 'invalidQuantity';
  }
  if (type === 'adjustment' && quantity > currentStock) return 'exceedsStock';
  return null;
}

/** Quanto o estoque muda com a movimentação (negativo quando tira). */
export function getMovementDelta(
  currentStock: number,
  type: StockMovementType,
  quantity: number,
): number {
  switch (type) {
    case 'purchase':
    case 'return':
    case 'initial':
      return quantity;
    case 'adjustment':
    case 'sale':
      return -quantity;
    case 'inventory':
      // No inventário a quantidade contada substitui o estoque.
      return quantity - currentStock;
  }
}
