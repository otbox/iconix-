import { useCallback, useEffect, useRef, useState } from 'react';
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
 * busca de novo (depois de cada venda, para o estoque mostrado já descontar
 * a venda anterior, e antes de dizer que um código lido não está cadastrado)
 * e devolve a lista nova. `loading` fica true enquanto uma carga não volta.
 */
export function useProducts() {
  const [products, setProducts] = useState<PdvProduct[]>([]);
  const [loading, setLoading] = useState(true);
  // A lista e a carga mais recentes, para as cargas que se cruzam.
  const current = useRef<PdvProduct[]>([]);
  const lastRequest = useRef(0);

  const load = useCallback(async (): Promise<PdvProduct[]> => {
    lastRequest.current += 1;
    const request = lastRequest.current;
    const fetched = await listProducts();
    const loaded = keepRealProducts(current.current, fetched);
    // Uma carga mais nova já saiu: ela é que atualiza a tela.
    if (request !== lastRequest.current) return loaded;
    current.current = loaded;
    setProducts(loaded);
    setLoading(false);
    return loaded;
  }, []);

  const reload = useCallback(() => {
    setLoading(true);
    return load();
  }, [load]);

  // Na abertura, loading já começa true.
  useEffect(() => {
    void load();
  }, [load]);

  return { products, loading, reload };
}
