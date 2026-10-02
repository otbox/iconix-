import { generatePath } from 'react-router';

export const ROUTE_PATHS = {
  home: '/',
  categories: '/categorias',
  cart: '/carrinho',
  profile: '/perfil',
  productDetails: '/produtos/:productId',
} as const;

export function getProductDetailsPath(productId: string): string {
  return generatePath(ROUTE_PATHS.productDetails, { productId });
}
