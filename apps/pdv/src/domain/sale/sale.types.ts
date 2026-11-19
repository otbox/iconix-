import type { CartLine } from './cart.js';
import type { PaymentMethod } from './payment.js';

/**
 * Venda pronta para gravar: a sacola fechada, já com o preço que a forma de
 * pagamento cobra em cada linha, e o pagamento recebido.
 */
export type SaleDraft = {
  lines: CartLine[];
  subtotalInCents: number;
  discountInCents: number;
  totalInCents: number;
  paymentMethod: PaymentMethod;
  /** Só no dinheiro; null no Pix e no cartão. */
  receivedInCents: number | null;
  /** Só no dinheiro; null no Pix e no cartão. */
  changeInCents: number | null;
  /** Operador do GET /api/v1/operators (#169). */
  operatorId: string;
  /** Nome do operador na hora da venda: o comprovante e o cupom mostram este. */
  operatorName: string;
};

/** Produto que a venda deixou com estoque negativo (aviso do backend, não bloqueia). */
export type StockWarning = {
  productId: string;
  name: string;
  /** Estoque depois da venda, em unidades. */
  stockQuantity: number;
};

/** Venda gravada no terminal, como a tela de "Registrada com Sucesso!" mostra. */
export type RegisteredSale = SaleDraft & {
  /**
   * id (UUID) gerado no terminal. É o id da venda na API local e no backend
   * principal, que aceitam o reenvio do mesmo id sem duplicar a venda.
   */
  id: string;
  /** Número temporário do terminal, ex.: "OFF-1042". */
  number: string;
  /** Data e hora em ISO 8601. */
  createdAt: string;
  /** false enquanto a venda não foi aceita pelo backend principal (pendente). */
  synced: boolean;
  /** true quando a API local não respondeu e a venda ficou só no navegador. */
  savedOnlyInBrowser: boolean;
  /** Avisos de estoque que o backend devolveu ao aceitar a venda. */
  stockWarnings: StockWarning[];
};

/** "OFF-0007": quatro dígitos, como o "#OFF-1042" do Figma (letra O, não zero). */
export function formatSaleNumber(sequence: number): string {
  return `OFF-${String(sequence).padStart(4, '0')}`;
}
