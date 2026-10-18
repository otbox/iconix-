import { useCallback, useEffect, useState } from 'react';
import { fetchCatalogProducts } from '../api/catalogProductsApi.js';
import type { CatalogProduct } from '../types.js';

export type CatalogProductsState =
  | { status: 'loading' }
  | { status: 'success'; products: CatalogProduct[] }
  | { status: 'error' };

// Última lista carregada, guardada em memória enquanto o catálogo está
// aberto. Ao voltar da página de um produto, a vitrine já monta com os
// produtos (e o ScrollRestoration consegue devolver a posição da rolagem);
// a busca ao backend continua acontecendo, para atualizar a lista.
let cachedProducts: CatalogProduct[] | null = null;

export function clearCatalogProductsCache() {
  cachedProducts = null;
}

function getInitialState(): CatalogProductsState {
  return cachedProducts
    ? { status: 'success', products: cachedProducts }
    : { status: 'loading' };
}

export function useCatalogProducts() {
  const [state, setState] = useState<CatalogProductsState>(getInitialState);
  // Mudar este número dispara o efeito de novo, refazendo a busca.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Cancela a requisição se o componente sair da tela antes da resposta
    // (e no double-mount do StrictMode em dev), evitando setState órfão.
    const controller = new AbortController();

    fetchCatalogProducts(controller.signal)
      .then((products) => {
        cachedProducts = products;
        setState({ status: 'success', products });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;

        console.error('Falha ao carregar os produtos do catálogo', { error });
        // Se já havia uma lista na tela, ela continua lá: só a atualização
        // falhou. O erro aparece apenas quando não há nada para mostrar.
        if (!cachedProducts) {
          setState({ status: 'error' });
        }
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((currentAttempt) => currentAttempt + 1);
  }, []);

  return { state, retry };
}
