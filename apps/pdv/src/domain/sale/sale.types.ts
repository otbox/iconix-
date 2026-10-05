import type { CartLine } from './cart.js';
import type { PaymentMethod } from './payment.js';

/** Venda pronta para gravar: a sacola fechada e o pagamento recebido. */
export type SaleDraft = {
  lines: CartLine[];
  subtotalInCents: number;
  discountInCents: number;
  totalInCents: number;
  paymentMethod: PaymentMethod;
  receivedInCents: number;
  changeInCents: number;
  operatorName: string;
};

/** Venda gravada no terminal, como a tela de "Registrada com Sucesso!" mostra. */
export type RegisteredSale = SaleDraft & {
  /** id da venda na pdv-local-api (uuid), ou um id local quando ela não respondeu. */
  id: string;
  /** Número temporário do terminal, ex.: "OFF-1042". */
  number: string;
  /** Data e hora em ISO 8601. */
  createdAt: string;
  /** false enquanto a venda não foi enviada ao backend principal. */
  synced: boolean;
  /** true quando a API local não respondeu e a venda ficou só no navegador. */
  savedOnlyInBrowser: boolean;
};

/** "OFF-0007": quatro dígitos, como o "#OFF-1042" do Figma (letra O, não zero). */
export function formatSaleNumber(sequence: number): string {
  return `OFF-${String(sequence).padStart(4, '0')}`;
}
