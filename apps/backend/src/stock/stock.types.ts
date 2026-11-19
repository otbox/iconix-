// Formato do estoque que a tela Gestão & Estoque do ERP recebe. Espelha
// apps/erp/src/domain/stock/stock.types.ts: mudou um, mude o outro.

/** Movimentações que o ERP registra à mão. */
export type ManualStockMovementType =
  'purchase' | 'return' | 'adjustment' | 'inventory';

/**
 * Inclui o que o sistema grava sozinho: a baixa de cada venda (`sale`) e o
 * saldo informado no cadastro do produto (`initial`).
 */
export type StockMovementType = ManualStockMovementType | 'sale' | 'initial';

export interface StockEntry {
  /** ISO 8601, com a hora da movimentação. */
  date: string;
  supplierName: string | null;
  invoiceNumber: string | null;
}

export interface StockItem {
  productId: string;
  currentStock: number;
  minStock: number;
  idealStock: number;
  unit: string;
  locationId: string | null;
  location: string | null;
  sublocation: string | null;
  lastEntry: StockEntry | null;
}

export interface StockLocation {
  id: string;
  name: string;
}

export interface StockSummary {
  critical: number;
  todayEntries: { units: number; invoiceNumbers: string[] };
  /** Null enquanto o inventário não tem como ser medido pelo sistema. */
  inventoryAccuracy: number | null;
  lastCountAt: string | null;
  lastInventoryAt: string | null;
}
