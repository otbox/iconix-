import { useMemo } from 'react';
import type { Product } from '../../domain/product/product.types.js';
import type { ProductExtras } from '../../domain/product/productExtras.types.js';
import { getProductExtras } from '../../infrastructure/api/productExtrasApi.js';

interface UseProductExtrasResult {
  /** Marca, SKU, EAN, promoção e Mais Vendido de cada produto, pelo id. */
  extrasById: ReadonlyMap<string, ProductExtras>;
}

// Os campos extras vêm junto com o produto (hoje, do adaptador provisório):
// não há o que carregar, só montar de novo quando a lista muda.
export function useProductExtras(
  products: readonly Product[],
): UseProductExtrasResult {
  const extrasById = useMemo(
    () =>
      new Map(
        products.map((product) => [product.id, getProductExtras(product)]),
      ),
    [products],
  );
  return { extrasById };
}
