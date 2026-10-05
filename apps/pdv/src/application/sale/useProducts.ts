import { useEffect, useState } from 'react';
import type { PdvProduct } from '../../domain/sale/product.types.js';
import { listProducts } from '../../infrastructure/api/productCatalogApi.js';

/** Produtos que a busca e o leitor de código de barras procuram. */
export function useProducts(): PdvProduct[] {
  const [products, setProducts] = useState<PdvProduct[]>([]);

  useEffect(() => {
    let active = true;
    listProducts().then((loaded) => {
      if (active) setProducts(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  return products;
}
