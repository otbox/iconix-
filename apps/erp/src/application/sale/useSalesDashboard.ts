import { useCallback, useEffect, useState } from 'react';
import type {
  SalePage,
  SalesFilters,
  SalesPeriodSummary,
} from '../../domain/sale/sale.types.js';
import {
  fetchRecentSales,
  fetchSalesSummary,
} from '../../infrastructure/api/salesApi.js';

export interface SalesDashboardData {
  summary: SalesPeriodSummary;
  recent: SalePage;
  /** Quando a resposta chegou, para o "Atualizado às HH:MM". */
  updatedAt: Date;
}

interface UseSalesDashboardResult {
  /** Null enquanto carrega ou com erro: o painel nunca mostra número velho. */
  data: SalesDashboardData | null;
  loading: boolean;
  error: string | null;
  /** "Atualizar" e "Tentar novamente": busca de novo o mesmo período. */
  reload: () => void;
}

export const SALES_DASHBOARD_ERROR =
  'Não foi possível carregar o painel de vendas.';

type Loaded = { key: string; data?: SalesDashboardData; error?: string };

/**
 * Resumo e últimas vendas do período, buscados juntos: trocar o período
 * troca os números e a lista ao mesmo tempo, e um erro em qualquer um deles
 * mostra o aviso com "Tentar novamente" no lugar dos dois.
 */
export function useSalesDashboard(
  period: Pick<SalesFilters, 'from' | 'to'>,
): UseSalesDashboardResult {
  const { from, to } = period;
  // Muda a cada "Atualizar", para buscar de novo com o mesmo período.
  const [attempt, setAttempt] = useState(0);
  // A resposta guarda a busca que a pediu: enquanto a da busca atual não
  // chega, o painel está carregando.
  const requestKey = JSON.stringify([from, to, attempt]);
  const [result, setResult] = useState<Loaded | null>(null);

  useEffect(() => {
    // Uma resposta que chega depois de o período mudar é descartada.
    let active = true;
    const current = { from, to };
    Promise.all([fetchSalesSummary(current), fetchRecentSales(current)])
      .then(([summary, recent]) => {
        if (active) {
          setResult({
            key: requestKey,
            data: { summary, recent, updatedAt: new Date() },
          });
        }
      })
      .catch(() => {
        if (active)
          setResult({ key: requestKey, error: SALES_DASHBOARD_ERROR });
      });
    return () => {
      active = false;
    };
  }, [from, to, requestKey]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const current = result?.key === requestKey ? result : null;

  return {
    data: current?.data ?? null,
    loading: current === null,
    error: current?.error ?? null,
    reload,
  };
}
