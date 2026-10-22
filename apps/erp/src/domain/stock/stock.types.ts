// Estoque de um produto, no formato que a tela Gestão & Estoque do Figma
// mostra e que o módulo de estoque do backend deve devolver em
// GET /api/v1/stock. Hoje vem do adaptador provisório
// (infrastructure/api/stockApi.ts).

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
 * Tipos de operação do painel Nova Entrada & Movimentação:
 * - purchase: Compra com NF-e (soma)
 * - return: Devolução (soma)
 * - adjustment: Ajuste / Quebra (tira)
 * - inventory: Inventário Geral (a quantidade contada vira o estoque)
 */
export type StockMovementType =
  'purchase' | 'return' | 'adjustment' | 'inventory';

/** Corpo do POST /api/v1/stock/movements. */
export interface StockMovementInput {
  productId: string;
  type: StockMovementType;
  /**
   * Unidades que entram (compra e devolução) ou saem (ajuste), sempre
   * positivas. No inventário, é a quantidade contada.
   */
  quantity: number;
  /** Dia da movimentação, "AAAA-MM-DD" (campo "Data de Entrada"). */
  date: string;
  /** Fornecedor de GET /api/v1/suppliers, quando a rota existir. */
  supplierId?: string | null;
  /** Fornecedor digitado (texto livre e opcional, #258). */
  supplierName?: string | null;
  invoiceNumber?: string | null;
  unitCost?: number | null; // centavos
  lot?: string | null;
  expiresAt?: string | null; // "AAAA-MM"
  reason?: string | null;
}

/** Movimentação registrada (GET /api/v1/stock/movements). */
export interface StockMovement extends StockMovementInput {
  id: string;
  createdAt: string; // ISO 8601
  previousStock: number;
  resultingStock: number;
}

export interface Supplier {
  id: string;
  name: string;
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
  /** Acurácia do inventário, de 0 a 100 (98,4%). */
  inventoryAccuracy: number;
  /** "Última contagem: Hoje, 08:30". */
  lastCountAt: string | null;
  /** "Último balanço físico há 3 dias". */
  lastInventoryAt: string | null;
}
