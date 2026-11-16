import { BadRequestException } from '@nestjs/common';

// Preço de venda do produto. Só o preço base (o do cartão) e o desconto do
// Pix vão para o banco; o preço Pix e o valor do desconto são sempre
// calculados aqui, para o cadastro, o catálogo e o estoque não divergirem.

/** Maior desconto aceito: acima disso o preço Pix chega a zero. */
export const MAX_PIX_DISCOUNT_PERCENT = 99.99;

export interface PixPricing {
  /** Preço no Pix/dinheiro, em centavos. */
  pixPrice: number;
  /** Desconto do Pix em centavos: o preço base menos o preço Pix. */
  pixDiscountAmount: number;
}

/**
 * Preço Pix e desconto de um produto, em centavos. A conta é feita em
 * inteiros (o percentual em centésimos) para não herdar ruído de ponto
 * flutuante, e arredonda meio centavo para cima. O desconto é o que sobra do
 * preço base, então `pixPrice + pixDiscountAmount` sempre fecha em `basePrice`.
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
 * Recusa a combinação em que o desconto zera o preço Pix: o produto ficaria de
 * graça no Pix. Vale para o preço base e o desconto já juntos, como ficam
 * depois de um PATCH que mandou só um deles.
 */
export function assertPayablePixPrice(
  basePrice: number,
  pixDiscountPercent: number,
): void {
  if (calculatePixPricing(basePrice, pixDiscountPercent).pixPrice < 1) {
    throw new BadRequestException(
      'pixDiscountPercent deixa o preço Pix menor que 1 centavo.',
    );
  }
}
