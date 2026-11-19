import type { CartLine } from './cart.js';
import type { PdvProduct } from './product.types.js';

// As mesmas formas do backend (apps/backend/src/sales/payment-methods.ts,
// #234). PROVISÓRIO: cartão sem separar crédito e débito até o PO decidir.
export const PAYMENT_METHODS = ['cash', 'pix', 'card'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Dinheiro',
  pix: 'Pix',
  card: 'Cartão',
};

/** Tecla de cada forma no pagamento (F4), como os "[1]", "[2]" do Figma. */
export const PAYMENT_METHOD_KEYS: Record<PaymentMethod, string> = {
  cash: '1',
  pix: '2',
  card: '3',
};

/** Só o dinheiro tem valor recebido e troco. */
export function acceptsReceivedAmount(method: PaymentMethod): boolean {
  return method === 'cash';
}

/**
 * Preço unitário que a forma cobra: dinheiro e Pix pagam o preço Pix (com o
 * desconto), cartão paga o preço base. É a mesma conferência do backend.
 */
export function unitPriceFor(
  method: PaymentMethod,
  product: PdvProduct,
): number {
  return method === 'card' ? product.cardPriceInCents : product.priceInCents;
}

/**
 * As linhas com o preço que a forma cobra: o comprovante, o cupom e a venda
 * gravada mostram o que o cliente pagou.
 */
export function priceLinesFor(
  lines: CartLine[],
  method: PaymentMethod,
): CartLine[] {
  return lines.map((line) => ({
    ...line,
    product: {
      ...line.product,
      priceInCents: unitPriceFor(method, line.product),
    },
  }));
}

/** Subtotal da sacola na forma escolhida. */
export function subtotalFor(lines: CartLine[], method: PaymentMethod): number {
  return lines.reduce(
    (total, line) => total + unitPriceFor(method, line.product) * line.quantity,
    0,
  );
}

export type PaymentInput = {
  subtotalInCents: number;
  /** Desconto em R$ (centavos), digitado pelo operador. Zero quando vazio. */
  discountInCents: number;
  /** Valor recebido do cliente; null enquanto o campo está vazio. */
  receivedInCents: number | null;
  /** Padrão: dinheiro. No Pix e no cartão, o recebido não conta. */
  paymentMethod?: PaymentMethod;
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
 * só fecha quando o recebido cobre o total; no Pix e no cartão, o valor cai
 * exato, sem recebido nem troco.
 */
export function calculatePayment({
  subtotalInCents,
  discountInCents,
  receivedInCents,
  paymentMethod = 'cash',
}: PaymentInput): PaymentResult {
  const discountError = validateDiscount(discountInCents, subtotalInCents);
  const totalInCents = subtotalInCents - (discountError ? 0 : discountInCents);
  const valid = subtotalInCents > 0 && discountError === null;

  if (!acceptsReceivedAmount(paymentMethod)) {
    return {
      totalInCents,
      changeInCents: 0,
      missingInCents: 0,
      discountError,
      canConfirm: valid,
    };
  }

  const paidInCents = receivedInCents ?? 0;
  const missingInCents = Math.max(totalInCents - paidInCents, 0);

  return {
    totalInCents,
    changeInCents: Math.max(paidInCents - totalInCents, 0),
    missingInCents,
    discountError,
    canConfirm: valid && receivedInCents !== null && missingInCents === 0,
  };
}
