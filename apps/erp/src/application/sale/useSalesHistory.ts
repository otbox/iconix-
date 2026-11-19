import { useCallback, useEffect, useState } from 'react';
import type {
  SaleDetail,
  SalePage,
  SalesFilters,
  TopProduct,
} from '../../domain/sale/sale.types.js';
import {
  fetchSaleDetail,
  fetchSalesPage,
  fetchTopProducts,
} from '../../infrastructure/api/salesApi.js';

interface SalesHistoryData {
  page: SalePage;
  topProducts: TopProduct[];
}

interface UseSalesHistoryResult {
  /** Null enquanto carrega ou com erro: a tela nunca mostra lista velha. */
  data: SalesHistoryData | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export const SALES_LOAD_ERROR =
  'Não foi possível carregar o histórico de vendas.';

/**
 * Lista e mais vendidos do período, buscados juntos: trocar o período troca
 * os dois, e um erro em qualquer um deles mostra o aviso com "Tentar
 * novamente" no lugar dos dois.
 */
export function useSalesHistory(filters: SalesFilters): UseSalesHistoryResult {
  const { from, to, productId, page } = filters;
  // Muda a cada "Tentar novamente", para buscar de novo com os mesmos filtros.
  const [attempt, setAttempt] = useState(0);
  // A resposta guarda a busca que a pediu: enquanto a da busca atual não
  // chega, a tela está carregando, sem precisar zerar nada no efeito.
  const requestKey = JSON.stringify([from, to, productId, page, attempt]);
  const [result, setResult] = useState<Loaded<SalesHistoryData> | null>(null);

  useEffect(() => {
    // Uma resposta que chega depois de o filtro mudar é descartada.
    let active = true;
    const current = { from, to, productId, page };
    Promise.all([fetchSalesPage(current), fetchTopProducts(current)])
      .then(([salesPage, topProducts]) => {
        if (active) {
          setResult({
            key: requestKey,
            data: { page: salesPage, topProducts },
          });
        }
      })
      .catch(() => {
        if (active) setResult({ key: requestKey, error: SALES_LOAD_ERROR });
      });
    return () => {
      active = false;
    };
  }, [from, to, productId, page, requestKey]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const current = result?.key === requestKey ? result : null;

  return {
    data: current?.data ?? null,
    loading: current === null,
    error: current?.error ?? null,
    reload,
  };
}

/** Resposta de uma busca: os dados ou a mensagem de erro. */
type Loaded<T> = { key: string; data?: T; error?: string };

interface UseSaleDetailResult {
  sale: SaleDetail | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** A venda aberta, com os itens. Com id null, não busca nada. */
export function useSaleDetail(id: string | null): UseSaleDetailResult {
  const [attempt, setAttempt] = useState(0);
  const requestKey = JSON.stringify([id, attempt]);
  const [result, setResult] = useState<Loaded<SaleDetail> | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetchSaleDetail(id)
      .then((detail) => {
        if (active) setResult({ key: requestKey, data: detail });
      })
      .catch(() => {
        if (active) {
          setResult({
            key: requestKey,
            error: 'Não foi possível carregar os itens da venda.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [id, requestKey]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const current = id && result?.key === requestKey ? result : null;

  return {
    sale: current?.data ?? null,
    loading: id !== null && current === null,
    error: current?.error ?? null,
    reload,
  };
}
