import {
  adjustPriceByPercent,
  type PriceAdjustmentDirection,
} from '../../../domain/product/priceAdjustment.js';
import { MAX_PRICE_CENTS } from '../ProductModal/priceInput.js';

// "10", "7,5", "7.5" ou "10%": até duas casas, com vírgula ou ponto.
const PERCENT_PATTERN = /^\d{1,4}(?:[.,]\d{1,2})?$/;

/** A porcentagem digitada; null quando não é um número válido. */
export function parsePercent(text: string): number | null {
  const normalized = text.trim().replace(/\s*%$/, '');
  if (!PERCENT_PATTERN.test(normalized)) return null;
  return Number(normalized.replace(',', '.'));
}

export interface BulkPriceProduct {
  id: string;
  name: string;
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
}

/**
 * O que impede o reajuste, já com o texto da tela; null quando ele pode ser
 * aplicado. O limite do preço é o mesmo do formulário de produto (inteiro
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
    adjustPriceByPercent(product.cashPrice, percent, direction),
  );
  if (newPrices.some((price) => price < 1)) {
    return 'Com essa redução, algum preço ficaria zerado. Use uma porcentagem menor.';
  }
  if (newPrices.some((price) => price > MAX_PRICE_CENTS)) {
    return 'Com esse aumento, algum preço passaria do máximo de R$ 21.474.836,47.';
  }
  return null;
}
