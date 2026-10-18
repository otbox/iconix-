import type { StockSituation } from '../stock/stockRules.js';
import type { ProductExtras } from './productExtras.types.js';

/**
 * Selo da coluna Status de Produtos & Preços. Cada linha mostra um só,
 * mesmo quando o produto se encaixa em mais de um.
 */
export type ProductBadge =
  | { kind: 'inactive' }
  | { kind: 'restock' }
  | { kind: 'promotion'; discountPercent: number }
  | { kind: 'bestSeller' }
  | { kind: 'active' };

/**
 * Desconto da promoção em porcentagem inteira, calculado pelos preços:
 * de R$ 119,90 por R$ 99,90 dá 17% (o Figma escreve -15%, que não bate com
 * os preços). Null quando o preço "de" não é maior que o à vista.
 */
export function getDiscountPercent(
  originalPrice: number | null,
  cashPrice: number,
): number | null {
  if (originalPrice === null || originalPrice <= cashPrice) return null;
  return Math.round(((originalPrice - cashPrice) / originalPrice) * 100);
}

export interface ProductBadgeInput {
  isActiveInCatalog: boolean;
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
  extras: Pick<ProductExtras, 'originalPrice' | 'isBestSeller'>;
  /** Null quando o produto não tem estoque cadastrado. */
  stockSituation: StockSituation | null;
}

// Ordem de prioridade: Inativo, Reposição, Promoção, Mais Vendido, Ativo.
// Fora do catálogo vem antes de tudo, porque o cliente nem vê o produto; o
// estoque abaixo do mínimo vem antes da promoção, porque pede uma ação.
// Só o CRÍTICO vira Reposição: a Caixinha, em ATENÇÃO, segue em Promoção.
export function getProductBadge(input: ProductBadgeInput): ProductBadge {
  if (!input.isActiveInCatalog) return { kind: 'inactive' };
  if (input.stockSituation === 'critical') return { kind: 'restock' };

  const discountPercent = getDiscountPercent(
    input.extras.originalPrice,
    input.cashPrice,
  );
  if (discountPercent !== null) return { kind: 'promotion', discountPercent };
  if (input.extras.isBestSeller) return { kind: 'bestSeller' };
  return { kind: 'active' };
}
