// Só "Dinheiro", que é a única forma de pagamento do Figma. Pix e cartão
// dependem de decisão do PO.
export type PaymentMethod = 'cash';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Dinheiro',
};

export type PaymentInput = {
  subtotalInCents: number;
  /** Desconto em R$ (centavos), digitado pelo operador. Zero quando vazio. */
  discountInCents: number;
  /** Valor recebido do cliente; null enquanto o campo está vazio. */
  receivedInCents: number | null;
};

export type PaymentResult = {
  totalInCents: number;
  changeInCents: number;
  /** Quanto falta receber para cobrir o total. */
  missingInCents: number;
  discountError: string | null;
  canConfirm: boolean;
};

function validateDiscount(
  discountInCents: number,
  subtotalInCents: number,
): string | null {
  if (discountInCents < 0) return 'O desconto não pode ser negativo.';
  if (discountInCents > subtotalInCents) {
    return 'O desconto não pode ser maior que o subtotal.';
  }
  return null;
}

/**
 * Total = subtotal − desconto; troco = recebido − total. Em dinheiro, a venda
 * só fecha quando o recebido cobre o total.
 */
export function calculatePayment({
  subtotalInCents,
  discountInCents,
  receivedInCents,
}: PaymentInput): PaymentResult {
  const discountError = validateDiscount(discountInCents, subtotalInCents);
  const totalInCents = subtotalInCents - (discountError ? 0 : discountInCents);
  const paidInCents = receivedInCents ?? 0;
  const missingInCents = Math.max(totalInCents - paidInCents, 0);

  return {
    totalInCents,
    changeInCents: Math.max(paidInCents - totalInCents, 0),
    missingInCents,
    discountError,
    canConfirm:
      subtotalInCents > 0 &&
      discountError === null &&
      receivedInCents !== null &&
      missingInCents === 0,
  };
}
