// As mesmas formas de pagamento do backend (apps/backend/src/sales/
// payment-methods.ts, #234). PROVISÓRIO: cartão sem separar crédito e débito.
export const PAYMENT_METHODS = ['cash', 'pix', 'card'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Só o dinheiro tem valor recebido e troco. */
export function acceptsReceivedAmount(method: PaymentMethod): boolean {
  return method === 'cash';
}
