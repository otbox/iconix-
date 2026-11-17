import { generatePath } from 'react-router';

export const ROUTE_PATHS = {
  home: '/',
  categories: '/categorias',
  cart: '/carrinho',
  productDetails: '/produtos/:productId',
} as const;

// Páginas que saíram do catálogo (US-16, #188). Um link antigo, salvo ou
// compartilhado, leva à vitrine em vez de cair no 404.
export const REMOVED_PATHS = ['/perfil'] as const;

export function getProductDetailsPath(productId: string): string {
  return generatePath(ROUTE_PATHS.productDetails, { productId });
}
