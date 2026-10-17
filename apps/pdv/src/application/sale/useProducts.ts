import { useCallback, useEffect, useState } from 'react';
import type { PdvProduct } from '../../domain/sale/product.types.js';
import { listProducts } from '../../infrastructure/api/productCatalogApi.js';
import { EXAMPLE_PRODUCTS } from '../../infrastructure/api/provisional/exampleProducts.js';

// PROVISÓRIO: sem o backend, listProducts devolve os produtos de exemplo. Se
// o caixa já tinha os produtos reais, continua com eles (os ids que o backend
// conhece), mas o estoque passa a "não conferido". Quando a pdv-local-api
// tiver a cópia local do catálogo (task [Back] #171), é ela que dá os
// produtos e o último estoque sem o backend, e este desvio pode sair.
function keepRealProducts(
  current: PdvProduct[],
  loaded: PdvProduct[],
): PdvProduct[] {
  if (loaded !== EXAMPLE_PRODUCTS) return loaded;
  if (current.length === 0 || current === EXAMPLE_PRODUCTS) return loaded;
  return current.map((product) => ({ ...product, stockQuantity: null }));
}

/**
 * Produtos que a busca e o leitor de código de barras procuram. `reload`
 * busca de novo (depois de cada venda), para o estoque mostrado já descontar
 * a venda anterior.
 */
export function useProducts() {
  const [products, setProducts] = useState<PdvProduct[]>([]);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    listProducts().then((loaded) => {
      if (active) setProducts((current) => keepRealProducts(current, loaded));
    });
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  return { products, reload };
}
