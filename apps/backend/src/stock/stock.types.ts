// Formato do estoque que a tela Gestão & Estoque do ERP recebe. Espelha
// apps/erp/src/domain/stock/stock.types.ts: mudou um, mude o outro.

/**
 * Movimentações que o ERP registra à mão (#180, telas da UX na #176):
 * - purchase: compra, soma
 * - return: devolução de cliente, soma
 * - supplier_return: devolução para o fornecedor, tira
 * - adjustment: ajuste manual, soma ou tira (`direction`)
 * - breakage: quebra / avaria, tira
 * - inventory: contagem, a quantidade contada vira o estoque
 */
export type ManualStockMovementType =
  | 'purchase'
  | 'return'
  | 'supplier_return'
  | 'adjustment'
  | 'breakage'
  | 'inventory';

/**
 * Inclui o que o sistema grava sozinho: a baixa de cada venda (`sale`) e o
 * saldo informado no cadastro do produto (`initial`).
 */
export type StockMovementType = ManualStockMovementType | 'sale' | 'initial';

/** Sentido do ajuste manual: `in` soma e `out` tira (o padrão). */
export type StockMovementDirection = 'in' | 'out';

/**
 * Card do "Impacto no Balanço" em que a movimentação entra:
 * - entries: entradas ao custo (compra, devolução de cliente, estoque
 *   inicial e o ajuste ou o inventário que somam)
 * - losses: perdas / quebras ao custo (quebra e o ajuste ou o inventário que
 *   tiram)
 * - sales: baixas das vendas do PDV
 * - supplierReturns: devolvido ao fornecedor (volta como crédito, não perda)
 */
export type BalanceGroup = 'entries' | 'losses' | 'sales' | 'supplierReturns';

/** Uma linha do resumo: quantas movimentações, unidades e valor ao custo. */
export interface BalanceLine {
  count: number;
  /** Unidades movimentadas, sem sinal. */
  units: number;
  /** Centavos, ao custo; só das movimentações com custo conhecido. */
  value: number;
}

/** O mesmo, por tipo e sentido (o inventário pode somar ou tirar). */
export interface BalanceTypeLine extends BalanceLine {
  type: StockMovementType;
  direction: StockMovementDirection;
  group: BalanceGroup;
}

/** GET /api/v1/stock/movements/impact: o impacto no balanço do período. */
export interface StockBalanceImpact {
  /** AAAA-MM-DD; null quando o período não foi limitado. */
  from: string | null;
  to: string | null;
  entries: BalanceLine;
  losses: BalanceLine;
  sales: BalanceLine;
  supplierReturns: BalanceLine;
  byType: BalanceTypeLine[];
  /** Movimentações sem custo conhecido, que ficam fora dos valores. */
  withoutCost: number;
}

export interface StockEntry {
  /** ISO 8601, com a hora da movimentação. */
  date: string;
  supplierName: string | null;
  invoiceNumber: string | null;
}

export interface StockItem {
  productId: string;
  currentStock: number;
  /**
   * O mínimo que vale para o produto: o dele ou, sem um, o padrão da loja.
   * Com o saldo nele ou abaixo, o produto é crítico.
   */
  minStock: number;
  /** O mínimo do próprio produto; null quando ele usa o padrão da loja. */
  productMinStock: number | null;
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

/** GET e PATCH /api/v1/stock/settings: a configuração de estoque da loja. */
export interface StockSettingsView {
  /** Mínimo dos produtos que não definem o próprio. */
  defaultMinStock: number;
}

export interface StockSummary {
  /** Produtos com o saldo no mínimo deles ou abaixo. */
  critical: number;
  todayEntries: { units: number; invoiceNumbers: string[] };
  /** Null enquanto o inventário não tem como ser medido pelo sistema. */
  inventoryAccuracy: number | null;
  lastCountAt: string | null;
  lastInventoryAt: string | null;
}
