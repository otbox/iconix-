import { calculatePixPricing } from '../products/pricing.util.js';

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
 * pagam o preço Pix (com o desconto), cartão paga o preço base.
 */
export function unitPriceFor(
  method: PaymentMethod,
  product: { basePrice: number; pixDiscountPercent: number },
): number {
  if (method === 'card') return product.basePrice;
  return calculatePixPricing(product.basePrice, product.pixDiscountPercent)
    .pixPrice;
}
