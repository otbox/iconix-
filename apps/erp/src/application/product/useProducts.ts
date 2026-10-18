import { useCallback, useEffect, useState } from 'react';
import type { Product } from '../../domain/product/product.types.js';
import { sortNewestFirst } from '../../domain/product/productOrder.js';
import { fetchProducts } from '../../infrastructure/api/productApi.js';

interface UseProductsResult {
  products: Product[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useProducts(): UseProductsResult {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Só a primeira busca mostra "Carregando". Ao buscar de novo depois de
  // salvar, a lista atual fica na tela até a nova chegar: a linha editada
  // não some, e o foco consegue voltar para o botão que abriu o formulário.
  // Pelo mesmo motivo, nada muda na tela antes da resposta.
  const load = useCallback(() => {
    fetchProducts()
      .then((list) => {
        setProducts(sortNewestFirst(list));
        setError(null);
      })
      .catch(() => setError('Não foi possível carregar os produtos.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { products, loading, error, refetch: load };
}
