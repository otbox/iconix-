import { useCallback, useEffect, useState } from 'react';
import type { StockMovement } from '../../domain/stock/stock.types.js';
import { fetchStockMovements } from '../../infrastructure/api/stockApi.js';

interface UseStockMovementsResult {
  /** Da mais nova para a mais antiga. */
  movements: StockMovement[];
  loading: boolean;
  error: string | null;
  /** O "Tentar novamente" do aviso de erro. */
  reload: () => void;
}

function byNewest(a: StockMovement, b: StockMovement): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt);
}

// Movimentações de estoque (GET /api/v1/stock/movements; hoje, as
// provisórias do stockApi). Quem usa monta o hook só enquanto a lista está
// na tela, então cada abertura busca de novo e mostra o que acabou de ser
// registrado.
export function useStockMovements(): UseStockMovementsResult {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Muda a cada "Tentar novamente", para o efeito buscar de novo.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // A lista pode fechar antes da resposta chegar.
    let active = true;
    fetchStockMovements()
      .then((list) => {
        if (!active) return;
        setMovements([...list].sort(byNewest));
        setError(null);
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar as movimentações.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setAttempt((prev) => prev + 1);
  }, []);

  return { movements, loading, error, reload };
}
