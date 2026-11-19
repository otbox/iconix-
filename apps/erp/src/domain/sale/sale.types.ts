// Vendas como o backend devolve (GET /api/v1/sales, /sales/top-products,
// /sales/summary e /sales/:id). Valores em centavos; datas em ISO (UTC).

/** Só dinheiro por enquanto, a única forma de pagamento do caixa do PDV. */
export type PaymentMethod = 'cash';

/** Uma linha do histórico. */
export interface SaleSummary {
  id: string;
  soldAt: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  /** Unidades vendidas (soma das quantidades). */
  itemsCount: number;
}

/** Uma página do histórico, da venda mais recente para a mais antiga. */
export interface SalePage {
  items: SaleSummary[];
  totalCount: number;
  page: number;
  limit: number;
}

export interface TopProduct {
  productId: string;
  name: string;
  /** Unidades vendidas no período. */
  quantity: number;
  /** Quantidade × preço cobrado, em centavos. */
  total: number;
}

/** Vendas e total de uma forma de pagamento no período. */
export interface PaymentMethodTotal {
  paymentMethod: PaymentMethod;
  salesCount: number;
  /** Total líquido (com desconto), em centavos. */
  total: number;
}

/** Resumo do período para o painel Início (GET /api/v1/sales/summary). */
export interface SalesPeriodSummary {
  /** Primeiro e último dia (AAAA-MM-DD, inclusivos) que o backend usou. */
  from: string;
  to: string;
  salesCount: number;
  /** Soma dos subtotais, antes do desconto. */
  grossTotal: number;
  discountTotal: number;
  /** Total vendido: grossTotal − discountTotal. */
  netTotal: number;
  /** netTotal ÷ salesCount, arredondado; 0 sem vendas. */
  averageTicket: number;
  byPaymentMethod: PaymentMethodTotal[];
  /** Os 5 mais vendidos por unidades. */
  topProducts: TopProduct[];
  /** Hora da venda mais recente do período; null sem vendas. */
  lastSoldAt: string | null;
}

export interface SaleDetailItem {
  productId: string;
  /** Nome do produto no momento da venda. */
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface SaleDetail {
  id: string;
  soldAt: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  receivedAmount: number | null;
  items: SaleDetailItem[];
}

/** Filtros da tela, que também ficam no endereço. */
export interface SalesFilters {
  /** Primeiro dia, AAAA-MM-DD (inclusivo). */
  from: string;
  /** Último dia, AAAA-MM-DD (inclusivo). */
  to: string;
  productId: string | null;
  page: number;
}
