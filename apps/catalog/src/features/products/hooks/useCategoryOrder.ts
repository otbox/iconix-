import { useEffect, useState } from 'react';
import { fetchCategoryOrder } from '../api/categoriesApi.js';

// Última ordem carregada, em memória enquanto o catálogo está aberto: ao
// voltar para a vitrine os chips já montam na ordem certa, sem pular.
let cachedCategoryOrder: string[] | null = null;

export function clearCategoryOrderCache() {
  cachedCategoryOrder = null;
}

/**
 * Nomes das categorias na ordem de exibição da API, ou null enquanto ela
 * carrega ou se a leitura falhar. Com null os chips ficam em ordem
 * alfabética: a vitrine nunca espera nem trava por causa da ordem.
 */
export function useCategoryOrder(): string[] | null {
  const [categoryOrder, setCategoryOrder] = useState(cachedCategoryOrder);

  useEffect(() => {
    const controller = new AbortController();

    fetchCategoryOrder(controller.signal)
      .then((order) => {
        cachedCategoryOrder = order;
        setCategoryOrder(order);
      })
      // Sem a ordem os chips continuam na tela, em ordem alfabética (ou na
      // última ordem carregada); não há o que mostrar ao cliente.
      .catch(() => {});

    return () => controller.abort();
  }, []);

  return categoryOrder;
}
