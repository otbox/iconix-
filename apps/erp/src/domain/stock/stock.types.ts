// Estoque de um produto, no formato que a tela Gestão & Estoque mostra e que
// o backend devolve em GET /api/v1/stock (infrastructure/api/stockApi.ts).
// Espelha apps/backend/src/stock/stock.types.ts: mudou um, mude o outro.

/** Última entrada do produto: a coluna "Última entrada". */
export interface StockEntry {
  date: string; // ISO 8601, com a hora
  supplierName: string | null; // null quando a entrada não informou
  invoiceNumber: string | null; // número da NF, sem "NF #"
}

export interface StockItem {
  productId: string;
  currentStock: number;
  minStock: number;
  idealStock: number;
  /** Unidade de contagem, ex.: "un". */
  unit: string;
  /** Área do estoque (GET /api/v1/stock/locations), para o filtro "Local". */
  locationId: string | null;
  /** Endereço na loja, ex.: "Corredor A-02". */
  location: string | null;
  /** Complemento do endereço, ex.: "Gaveta 01 (Balcão)". */
  sublocation: string | null;
  lastEntry: StockEntry | null;
}

/** Os três números que decidem a situação do estoque. */
export type StockLevels = Pick<
  StockItem,
  'currentStock' | 'minStock' | 'idealStock'
>;

/**
 * Tipos de movimentação que o ERP registra (#180, telas da UX na #176):
 * - purchase: Compra, com ou sem NF-e (soma)
 * - return: Devolução de cliente (soma)
 * - supplier_return: Devolução para fornecedor (tira)
 * - adjustment: Ajuste manual (soma ou tira, pelo `direction`)
 * - breakage: Quebra / Avaria (tira)
 * - inventory: Inventário (a quantidade contada vira o estoque); o painel
 *   não registra mais, mas o histórico ainda traz
 */
export type StockMovementType =
  | 'purchase'
  | 'return'
  | 'supplier_return'
  | 'adjustment'
  | 'breakage'
  | 'inventory';

/**
 * No histórico, além das do painel, entram a baixa que cada venda grava
 * (`sale`) e o saldo informado no cadastro do produto (`initial`).
 */
export type StockMovementRecordType = StockMovementType | 'sale' | 'initial';

/** Sentido do ajuste manual: `in` soma e `out` tira (o padrão). */
export type StockMovementDirection = 'in' | 'out';

/** Corpo do POST /api/v1/stock/movements. */
export interface StockMovementInput {
  productId: string;
  type: StockMovementType;
  /**
   * Unidades que entram ou saem, sempre positivas; o sentido vem do tipo e,
   * no ajuste, do `direction`. No inventário, é a quantidade contada.
   */
  quantity: number;
  /** Só no ajuste. */
  direction?: StockMovementDirection;
  /** Dia da movimentação, "AAAA-MM-DD" (campo "Data de Entrada"). */
  date: string;
  /** Fornecedor digitado (texto livre e opcional, #258). */
  supplierName?: string | null;
  /**
   * Fornecedor cadastrado (#306), só na compra e na devolução ao fornecedor.
   * Sem ele e sem supplierName, o backend usa o fornecedor do produto.
   */
  supplierId?: string | null;
  invoiceNumber?: string | null;
  unitCost?: number | null; // centavos
  /**
   * Só na compra: o preço base (o do cartão), em centavos, que o produto passa
   * a ter. Sem ele, o preço não muda.
   */
  basePrice?: number;
  /** Só na compra: o desconto do Pix, em %, que o produto passa a ter (0 tira). */
  pixDiscountPercent?: number;
  lot?: string | null;
  expiresAt?: string | null; // "AAAA-MM"
  reason?: string | null;
}

/**
 * Corpo do POST /api/v1/stock/movements/batch (#308): a entrada por leitura,
 * vários produtos de uma vez, cada um como uma compra, numa transação. Sem
 * fornecedor, cada produto usa o seu.
 */
export interface StockEntryBatchInput {
  /** "AAAA-MM-DD". */
  date: string;
  items: { productId: string; quantity: number }[];
}

/** Movimentação registrada (GET /api/v1/stock/movements). */
export interface StockMovement extends Omit<
  StockMovementInput,
  'type' | 'direction' | 'basePrice' | 'pixDiscountPercent'
> {
  id: string;
  type: StockMovementRecordType;
  createdAt: string; // ISO 8601
  previousStock: number;
  resultingStock: number;
}

export interface StockLocation {
  id: string;
  name: string;
}

/** Indicadores do topo da tela (GET /api/v1/stock/summary). */
export interface StockSummary {
  /** Produtos abaixo do mínimo: "3 críticos". */
  critical: number;
  /** Card "Entradas do dia": unidades e as NFs recebidas hoje. */
  todayEntries: { units: number; invoiceNumbers: string[] };
  /** Acurácia do inventário, de 0 a 100 (98,4%). Null sem medição: o card some. */
  inventoryAccuracy: number | null;
  /** "Última contagem: Hoje, 08:30". */
  lastCountAt: string | null;
  /** "Último balanço físico há 3 dias". */
  lastInventoryAt: string | null;
}

/** Filtros da lista de movimentações (GET /api/v1/stock/movements). */
export interface StockMovementsQuery {
  productId?: string;
  type?: StockMovementRecordType;
  /** AAAA-MM-DD, dia da movimentação, com as duas pontas. */
  from?: string;
  to?: string;
  limit?: number;
}

/**
 * Card do "Impacto no Balanço" em que a movimentação entra (#180):
 * entradas, perdas / quebras, vendas e devoluções ao fornecedor.
 */
export type BalanceGroup = 'entries' | 'losses' | 'sales' | 'supplierReturns';

/** Uma linha do resumo: quantas movimentações, unidades e valor ao custo. */
export interface BalanceLine {
  count: number;
  units: number;
  /** Centavos, só das movimentações com custo conhecido. */
  value: number;
}

export interface BalanceTypeLine extends BalanceLine {
  type: StockMovementRecordType;
  direction: StockMovementDirection;
  group: BalanceGroup;
}

/** Impacto no balanço do período (GET /api/v1/stock/movements/impact). */
export interface StockBalanceImpact {
  from: string | null;
  to: string | null;
  entries: BalanceLine;
  losses: BalanceLine;
  sales: BalanceLine;
  supplierReturns: BalanceLine;
  byType: BalanceTypeLine[];
  /** Movimentações sem custo conhecido, fora dos valores. */
  withoutCost: number;
}
