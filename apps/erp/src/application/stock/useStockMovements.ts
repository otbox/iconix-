import { useCallback, useEffect, useState } from 'react';
import type {
  StockBalanceImpact,
  StockMovement,
  StockMovementsQuery,
} from '../../domain/stock/stock.types.js';
import {
  fetchBalanceImpact,
  fetchStockMovements,
} from '../../infrastructure/api/stockApi.js';

// O backend devolve no máximo 500 por chamada: a lista pagina do lado da
// tela, sobre as 500 mais novas do período.
export const MAX_LISTED_MOVEMENTS = 500;

interface UseStockMovementsOptions extends Omit<StockMovementsQuery, 'limit'> {
  /** Também busca o "Impacto no Balanço" do período (só na lista geral). */
  withImpact?: boolean;
}

interface UseStockMovementsResult {
  /** Da mais nova para a mais antiga. */
  movements: StockMovement[];
  /** Null sem withImpact ou antes de carregar. */
  impact: StockBalanceImpact | null;
  loading: boolean;
  error: string | null;
  /** O "Tentar novamente" do aviso de erro. */
  reload: () => void;
}

function byNewest(a: StockMovement, b: StockMovement): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt);
}

// Movimentações de estoque (GET /api/v1/stock/movements) e o impacto no
// balanço do período (GET /api/v1/stock/movements/impact). Busca de novo a
// cada filtro e a cada abertura da lista, e mostra o que acabou de ser
// registrado.
export function useStockMovements({
  productId,
  type,
  from,
  to,
  withImpact = false,
}: UseStockMovementsOptions = {}): UseStockMovementsResult {
  // Muda a cada "Tentar novamente", para o efeito buscar de novo.
  const [attempt, setAttempt] = useState(0);
  // A busca de agora: enquanto a resposta guardada for de outra, carrega.
  const requestKey = JSON.stringify([
    productId,
    type,
    from,
    to,
    withImpact,
    attempt,
  ]);
  const [result, setResult] = useState<{
    key: string;
    movements: StockMovement[];
    impact: StockBalanceImpact | null;
    error: string | null;
  }>({ key: '', movements: [], impact: null, error: null });

  useEffect(() => {
    // A lista pode fechar, ou o filtro mudar, antes da resposta chegar.
    let active = true;
    Promise.all([
      fetchStockMovements({
        productId,
        type,
        from,
        to,
        limit: MAX_LISTED_MOVEMENTS,
      }),
      withImpact ? fetchBalanceImpact({ from, to }) : Promise.resolve(null),
    ])
      .then(([list, summary]) => {
        if (!active) return;
        setResult({
          key: requestKey,
          movements: [...list].sort(byNewest),
          impact: summary,
          error: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setResult({
          key: requestKey,
          movements: [],
          impact: null,
          error: 'Não foi possível carregar as movimentações.',
        });
      });
    return () => {
      active = false;
    };
  }, [requestKey, productId, type, from, to, withImpact]);

  const reload = useCallback(() => setAttempt((prev) => prev + 1), []);
  const loading = result.key !== requestKey;

  return {
    movements: loading ? [] : result.movements,
    impact: loading ? null : result.impact,
    loading,
    error: loading ? null : result.error,
    reload,
  };
}
