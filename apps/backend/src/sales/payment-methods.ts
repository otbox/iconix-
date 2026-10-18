// Só dinheiro por enquanto, a única forma de pagamento do caixa do PDV.
// Pix e cartão dependem de decisão do PO.
export const PAYMENT_METHODS = ['cash'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
