import type { Product } from '../../../domain/product/product.types.js';
import {
  getDiscountPercent,
  getProductBadge,
  type ProductBadge,
} from '../../../domain/product/productBadge.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import {
  getStockSituation,
  type StockSituation,
} from '../../../domain/stock/stockRules.js';

/**
 * Uma linha de Produtos & Preços: o produto do backend (com o código, o EAN,
 * a marca e o detalhe) com os campos que vêm dos dados provisórios (promoção
 * e Mais Vendido), o estoque e o que sai deles (situação do estoque, desconto
 * e selo).
 */
export interface ProductListItem {
  product: Product;
  extras: ProductExtras;
  /** Null enquanto o estoque carrega, se ele falhar ou para um produto
   *  cadastrado depois da carga: a coluna mostra "—". */
  stock: StockItem | null;
  stockSituation: StockSituation | null;
  /** Desconto da promoção (17 = -17%); null fora de promoção. */
  discountPercent: number | null;
  badge: ProductBadge;
}

export function buildProductListItems(
  products: readonly Product[],
  extrasById: ReadonlyMap<string, ProductExtras>,
  stockByProductId: ReadonlyMap<string, StockItem>,
): ProductListItem[] {
  return products.flatMap((product) => {
    const extras = extrasById.get(product.id);
    if (!extras) return [];
    const stock = stockByProductId.get(product.id) ?? null;
    const stockSituation = stock ? getStockSituation(stock) : null;
    return [
      {
        product,
        extras,
        stock,
        stockSituation,
        discountPercent: getDiscountPercent(
          extras.originalPrice,
          product.pixPrice,
        ),
        badge: getProductBadge({
          isActiveInCatalog: product.isActiveInCatalog,
          pixPrice: product.pixPrice,
          extras,
          stockSituation,
        }),
      },
    ];
  });
}

/** O texto do selo: "Promoção -17%", "Reposição"... */
export function describeBadge(badge: ProductBadge): string {
  switch (badge.kind) {
    case 'inactive':
      return 'Inativo';
    case 'restock':
      return 'Reposição';
    case 'promotion':
      return `Promoção -${badge.discountPercent}%`;
    case 'bestSeller':
      return 'Mais Vendido';
    case 'active':
      return 'Ativo';
  }
}
