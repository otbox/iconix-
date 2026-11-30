import { useEffect, useState } from 'react';
import { fetchMostSearchedProducts } from '../api/catalogProductsApi.js';
import type { CatalogProduct } from '../types.js';

/**
 * Os produtos mais buscados na semana, na ordem da API, ou null enquanto
 * carregam ou se a leitura falhar (a seção some nesses casos).
 */
export function useMostSearchedProducts(
  limit: number,
): CatalogProduct[] | null {
  const [products, setProducts] = useState<CatalogProduct[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchMostSearchedProducts(limit, controller.signal)
      .then(setProducts)
      .catch(() => {
        if (!controller.signal.aborted) setProducts(null);
      });

    return () => controller.abort();
  }, [limit]);

  return products;
}
