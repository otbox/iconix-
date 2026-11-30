import {
  calculateEffectivePricing,
  type PromotionColumns,
} from '../products/promotion.util.js';

// Formas de pagamento do caixa (#234). PROVISÓRIO: o cartão não separa
// crédito de débito até o PO decidir; os dois pagam o preço base.
export const PAYMENT_METHODS = ['cash', 'pix', 'card'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Só o dinheiro tem valor recebido e troco. */
export function acceptsReceivedAmount(method: PaymentMethod): boolean {
  return method === 'cash';
}

/**
 * Preço unitário que a forma de pagamento cobra, em centavos: dinheiro e Pix
 * pagam o preço Pix (com o desconto), cartão paga o preço base. Os dois são
 * os em vigor no instante da venda (`soldAt`): dentro do período de uma
 * promoção (#243), os promocionais, os mesmos que o GET /products manda ao PDV.
 */
export function unitPriceFor(
  method: PaymentMethod,
  product: PromotionColumns & { basePrice: number; pixDiscountPercent: number },
  soldAt: Date,
): number {
  const pricing = calculateEffectivePricing(product, soldAt);
  return method === 'card' ? pricing.basePrice : pricing.pixPrice;
}
