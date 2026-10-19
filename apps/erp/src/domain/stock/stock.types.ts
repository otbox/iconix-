// Estoque de um produto, no formato que a tela Gestão & Estoque do Figma
// mostra e que o módulo de estoque do backend deve devolver em
// GET /api/v1/stock. Hoje vem do adaptador provisório
// (infrastructure/api/stockApi.ts).

/** Última entrada do produto: a coluna "Última entrada". */
export interface StockEntry {
  date: string; // ISO 8601, com a hora
  supplierName: string;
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
 * - return: Devolução; de cliente soma, para o fornecedor tira (direction)
 * - adjustment: Ajuste manual; tira ou, com direction "in", soma
 * - breakage: Quebra / Avaria (tira), separada do ajuste como no v2 do Figma
 * - inventory: Inventário (a quantidade contada vira o estoque)
 * O efeito de cada um segue o v2 do Figma e ainda é confirmado pelo PO com
 * o cliente (task [UX] da US-14).
 */
export type StockMovementType =
  'purchase' | 'return' | 'adjustment' | 'breakage' | 'inventory';

/**
 * Tipos que só o backend grava, e o ERP só lê: a venda do PDV ("Venda PDV"
 * na lista, saída). Entra na lista se o PO confirmar a venda como
 * movimentação (task [Back] de movimentações da US-14).
 */
export type StockMovementRecordType = StockMovementType | 'sale';

/**
 * Sentido da devolução e do ajuste: "in" soma, "out" tira. Sem ele, vale o
 * de antes do campo existir: a devolução soma (de cliente) e o ajuste tira.
 * Os outros tipos não usam o campo.
 */
export type StockMovementDirection = 'in' | 'out';

/** Corpo do POST /api/v1/stock/movements. */
export interface StockMovementInput {
  productId: string;
  type: StockMovementType;
  /**
   * Unidades que entram ou saem, sempre positivas; o sentido vem do tipo e
   * do direction. No inventário, é a quantidade contada.
   */
  quantity: number;
  /** Só na devolução e no ajuste; ver StockMovementDirection. */
  direction?: StockMovementDirection | null;
  /** Dia da movimentação, "AAAA-MM-DD" (campo "Data de Entrada"). */
  date: string;
  supplierId?: string | null;
  invoiceNumber?: string | null;
  unitCost?: number | null; // centavos
  lot?: string | null;
  expiresAt?: string | null; // "AAAA-MM"
  reason?: string | null;
}

/** Movimentação registrada (GET /api/v1/stock/movements). */
export interface StockMovement extends Omit<StockMovementInput, 'type'> {
  type: StockMovementRecordType;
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
