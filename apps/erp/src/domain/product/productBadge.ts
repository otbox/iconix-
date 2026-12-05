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
 * Desconto da promoção em porcentagem inteira, calculado pelos preços Pix
 * normal e em vigor que o backend manda: de R$ 119,90 por R$ 99,90 dá 17% (o
 * Figma escreve -15%, que não bate com os preços). Como o desconto do Pix
 * incide igual nos dois, dá o mesmo % do preço do cartão. Null quando o
 * preço "de" não é maior que o à vista (fora da promoção, ele vem null).
 */
export function getDiscountPercent(
  originalPrice: number | null,
  pixPrice: number,
): number | null {
  if (originalPrice === null || originalPrice <= pixPrice) return null;
  return Math.round(((originalPrice - pixPrice) / originalPrice) * 100);
}

export interface ProductBadgeInput {
  isActiveInCatalog: boolean;
  pixPrice: number; // centavos; preço à vista (Pix/dinheiro) em vigor
  /** Centavos; preço à vista normal, só enquanto a promoção vale. */
  originalPixPrice: number | null;
  extras: Pick<ProductExtras, 'isBestSeller'>;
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
    input.originalPixPrice,
    input.pixPrice,
  );
  if (discountPercent !== null) return { kind: 'promotion', discountPercent };
  if (input.extras.isBestSeller) return { kind: 'bestSeller' };
  return { kind: 'active' };
}
