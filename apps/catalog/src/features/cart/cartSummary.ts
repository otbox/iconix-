import type { CatalogProduct } from '../products/types.js';
import type { CartItem } from './types.js';

export type CartSummaryLine =
  | {
      status: 'available';
      product: CatalogProduct;
      quantity: number;
      subtotalInCents: number;
    }
  // O produto esgotou depois de entrar no carrinho: ainda tem nome e foto
  // para mostrar, mas não entra no total nem no pedido.
  | { status: 'outOfStock'; product: CatalogProduct; quantity: number }
  // O produto foi inativado ou removido depois de entrar no carrinho: não há
  // mais nome nem preço para mostrar.
  | { status: 'unavailable'; productId: string };

export type CartSummary = {
  lines: CartSummaryLine[];
  /** Soma, em centavos, só dos produtos que estão no catálogo e em estoque. */
  totalInCents: number;
};

// Junta os itens do carrinho (id e quantidade) com a lista atual do catálogo,
// de onde vêm nome, foto e preço. A soma é feita em centavos, sem casas
// decimais, para não acumular erro de arredondamento.
export function buildCartSummary(
  items: CartItem[],
  catalogProducts: CatalogProduct[],
): CartSummary {
  const productsById = new Map(
    catalogProducts.map((product) => [product.id, product]),
  );

  const lines = items.map((item): CartSummaryLine => {
    const product = productsById.get(item.productId);
    if (!product) {
      return { status: 'unavailable', productId: item.productId };
    }

    if (!product.isAvailable) {
      return { status: 'outOfStock', product, quantity: item.quantity };
    }

    return {
      status: 'available',
      product,
      quantity: item.quantity,
      subtotalInCents: product.cashPrice * item.quantity,
    };
  });

  const totalInCents = lines.reduce(
    (total, line) =>
      line.status === 'available' ? total + line.subtotalInCents : total,
    0,
  );

  return { lines, totalInCents };
}
