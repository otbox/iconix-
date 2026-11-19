import {
  adjustPriceByPercent,
  type PriceAdjustmentDirection,
} from '../../../domain/product/priceAdjustment.js';
import { calculatePixPricing } from '../../../domain/product/pricing.js';
import { MAX_PRICE_CENTS } from '../ProductModal/priceInput.js';

export { parsePercent } from '../ProductModal/priceInput.js';

export interface BulkPriceProduct {
  id: string;
  name: string;
  basePrice: number; // centavos; preço base (o do cartão), sem desconto
  pixDiscountPercent: number; // % do desconto no Pix, que o reajuste mantém
}

/**
 * O que impede o reajuste, já com o texto da tela; null quando ele pode ser
 * aplicado. O reajuste muda o preço base (o do cartão). O limite do preço é o mesmo do formulário de produto (inteiro
 * de 32 bits do banco).
 */
export function validateBulkPrice(
  percent: number | null,
  direction: PriceAdjustmentDirection,
  products: readonly BulkPriceProduct[],
): string | null {
  if (percent === null || percent <= 0) {
    return 'Informe uma porcentagem maior que zero, como 10 ou 7,5.';
  }
  if (direction === 'decrease' && percent >= 100) {
    return 'A redução precisa ser menor que 100%.';
  }
  const newPrices = products.map((product) =>
    adjustPriceByPercent(product.basePrice, percent, direction),
  );
  if (newPrices.some((price) => price < 1)) {
    return 'Com essa redução, algum preço ficaria zerado. Use uma porcentagem menor.';
  }
  if (newPrices.some((price) => price > MAX_PRICE_CENTS)) {
    return 'Com esse aumento, algum preço passaria do máximo de R$ 21.474.836,47.';
  }
  // O desconto do Pix fica como está, então o Pix acompanha o preço base: um
  // preço baixo com desconto alto pode chegar a zero.
  const zeroedPix = products.some(
    (product, index) =>
      calculatePixPricing(newPrices[index], product.pixDiscountPercent)
        .pixPrice < 1,
  );
  if (zeroedPix) {
    return 'Com essa redução, o preço no Pix de algum produto ficaria zerado. Use uma porcentagem menor.';
  }
  return null;
}
