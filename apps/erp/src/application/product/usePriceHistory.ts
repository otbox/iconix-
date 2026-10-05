import { useEffect, useState } from 'react';
import type { Product } from '../../domain/product/product.types.js';
import type { PriceHistoryEntry } from '../../domain/product/productExtras.types.js';
import { fetchPriceHistory } from '../../infrastructure/api/productExtrasApi.js';

interface UsePriceHistoryResult {
  /** Do preço mais antigo ao atual. */
  entries: PriceHistoryEntry[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

interface LoadedHistory {
  key: string;
  entries: PriceHistoryEntry[];
  error: string | null;
}

/** Histórico de preço do produto aberto; null quando nenhum está aberto. */
export function usePriceHistory(
  product: Product | null,
): UsePriceHistoryResult {
  const [loaded, setLoaded] = useState<LoadedHistory | null>(null);
  const [attempt, setAttempt] = useState(0);

  // A chave diz de qual produto e de qual tentativa é a resposta. Trocar de
  // produto antes da resposta chegar não mostra o histórico do anterior, e
  // o "carregando" sai da própria chave, sem mudar o estado antes da busca.
  const key = product ? `${product.id}#${attempt}` : null;

  useEffect(() => {
    if (!product || key === null) return;
    let ignore = false;
    fetchPriceHistory(product)
      .then((entries) => {
        if (!ignore) setLoaded({ key, entries, error: null });
      })
      .catch(() => {
        if (!ignore) {
          setLoaded({
            key,
            entries: [],
            error: 'Não foi possível carregar o histórico de preço.',
          });
        }
      });
    return () => {
      ignore = true;
    };
  }, [product, key]);

  const current = loaded !== null && loaded.key === key ? loaded : null;
  return {
    entries: current?.entries ?? [],
    loading: key !== null && current === null,
    error: current?.error ?? null,
    reload: () => setAttempt((count) => count + 1),
  };
}
