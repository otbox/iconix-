import { useCallback, useEffect, useState } from 'react';
import { fetchCatalogProducts } from '../api/catalogProductsApi.js';
import type { CatalogProduct } from '../types.js';

export type CatalogProductsState =
  | { status: 'loading' }
  | { status: 'success'; products: CatalogProduct[] }
  | { status: 'error' };

export function useCatalogProducts() {
  const [state, setState] = useState<CatalogProductsState>({
    status: 'loading',
  });
  // Mudar este número dispara o efeito de novo, refazendo a busca.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Cancela a requisição se o componente sair da tela antes da resposta
    // (e no double-mount do StrictMode em dev), evitando setState órfão.
    const controller = new AbortController();

    fetchCatalogProducts(controller.signal)
      .then((products) => setState({ status: 'success', products }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;

        console.error('Falha ao carregar os produtos do catálogo', { error });
        setState({ status: 'error' });
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((currentAttempt) => currentAttempt + 1);
  }, []);

  return { state, retry };
}
