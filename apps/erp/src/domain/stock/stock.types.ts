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
 * Tipos de operação do painel Nova Entrada & Movimentação:
 * - purchase: Compra, com ou sem NF-e (soma)
 * - return: Devolução (soma)
 * - adjustment: Ajuste / Quebra (tira)
 * - inventory: Inventário Geral (a quantidade contada vira o estoque)
 */
export type StockMovementType =
  'purchase' | 'return' | 'adjustment' | 'inventory';

/**
 * No histórico, além das do painel, entram a baixa que cada venda grava
 * (`sale`) e o saldo informado no cadastro do produto (`initial`).
 */
export type StockMovementRecordType =
  | StockMovementType
  | 'sale'
  | 'initial'
  // Quebra / avaria e devolução para o fornecedor (#180): o backend já
  // aceita; o painel ainda não registra (pendente da #180).
  | 'breakage'
  | 'supplier_return';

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
  /** Fornecedor digitado (texto livre e opcional, #258). */
  supplierName?: string | null;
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

/** Movimentação registrada (GET /api/v1/stock/movements). */
export interface StockMovement extends Omit<
  StockMovementInput,
  'type' | 'basePrice' | 'pixDiscountPercent'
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
