// Precificação do produto. O banco guarda só o custo, o preço base (o do
// cartão, sem desconto) e o desconto do Pix; o preço Pix, o markup e o lucro
// são sempre calculados. Os valores em dinheiro são inteiros em centavos.

/** Maior desconto do Pix aceito pelo backend: acima disso o Pix chega a zero. */
export const MAX_PIX_DISCOUNT_PERCENT = 99.99;

export interface PixPricing {
  /** Preço no Pix/dinheiro, em centavos. */
  pixPrice: number;
  /** Desconto do Pix em centavos: o preço base menos o preço Pix. */
  pixDiscountAmount: number;
}

/**
 * Preço Pix e desconto, em centavos, pela mesma conta do backend: em
 * inteiros (o percentual em centésimos), arredondando meio centavo para cima.
 * O desconto é o que sobra do preço base, então a soma dos dois fecha nele.
 */
export function calculatePixPricing(
  basePrice: number,
  pixDiscountPercent: number,
): PixPricing {
  const basisPoints = Math.round(pixDiscountPercent * 100);
  const pixPrice = Math.round((basePrice * (10000 - basisPoints)) / 10000);
  return { pixPrice, pixDiscountAmount: basePrice - pixPrice };
}

/**
 * Markup sobre o custo, em %: (preço − custo) ÷ custo. Sem custo não há
 * markup (a conta dividiria por zero): devolve null.
 */
export function calculateMarkupPercent(
  costPrice: number,
  price: number,
): number | null {
  if (costPrice <= 0) return null;
  return ((price - costPrice) / costPrice) * 100;
}

/** Preço final, em centavos, de um custo com o markup (em %, até 2 casas). */
export function calculatePriceFromMarkup(
  costPrice: number,
  markupPercent: number,
): number {
  const basisPoints = Math.round(markupPercent * 100);
  return Math.round((costPrice * (10000 + basisPoints)) / 10000);
}

/** Lucro por unidade, em centavos: o preço menos o custo. */
export function calculateProfit(costPrice: number, price: number): number {
  return price - costPrice;
}
