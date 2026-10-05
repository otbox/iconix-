import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  StockItem,
  StockLocation,
  StockMovementInput,
  StockSummary,
  Supplier,
} from '../../domain/stock/stock.types.js';
import {
  validateStockMovement,
  type StockMovementProblem,
} from '../../domain/stock/stockRules.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import {
  fetchStockOverview,
  registerStockMovement,
  type StockOverview,
} from '../../infrastructure/api/stockApi.js';
import {
  isNetworkError,
  NETWORK_ERROR_MESSAGE,
} from '../product/productSaveError.js';

export type RegisterMovementResult =
  { status: 'saved'; item: StockItem } | { status: 'error'; message: string };

interface UseStockResult {
  items: StockItem[];
  /** O estoque de cada produto, pelo id do produto. */
  itemsByProductId: ReadonlyMap<string, StockItem>;
  suppliers: Supplier[];
  locations: StockLocation[];
  /** Null até a primeira carga terminar. */
  summary: StockSummary | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  registerMovement: (
    input: StockMovementInput,
  ) => Promise<RegisterMovementResult>;
  saving: boolean;
}

// Listas vazias fixas: sem elas, cada render antes da carga criaria uma
// lista nova, e um efeito que dependa delas rodaria de novo à toa.
const NO_SUPPLIERS: Supplier[] = [];
const NO_LOCATIONS: StockLocation[] = [];

function describeProblem(
  problem: StockMovementProblem,
  input: StockMovementInput,
  item: StockItem,
): string {
  if (problem === 'exceedsStock') {
    return `O ajuste não pode tirar mais do que o estoque atual (${item.currentStock} ${item.unit}).`;
  }
  return input.type === 'inventory'
    ? 'Informe a quantidade contada, um número inteiro a partir de zero.'
    : 'Informe uma quantidade inteira maior que zero.';
}

function describeMovementError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (hasBackendStatus(error, HTTP_STATUS.NOT_FOUND)) {
    return 'Este produto não está mais cadastrado. Atualize a lista e tente novamente.';
  }
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return 'O servidor recusou a movimentação. Confira os dados e tente novamente.';
  }
  return 'Não foi possível registrar a movimentação. Tente novamente.';
}

export function useStock(): UseStockResult {
  const [overview, setOverview] = useState<StockOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Como no useCategories, o estado só muda quando a resposta chega.
  const load = useCallback(() => {
    fetchStockOverview()
      .then((data) => {
        setOverview(data);
        setError(null);
      })
      .catch(() => setError('Não foi possível carregar o estoque.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reload = () => {
    setLoading(true);
    setError(null);
    load();
  };

  const items = useMemo(() => overview?.items ?? [], [overview]);
  const itemsByProductId = useMemo(
    () => new Map(items.map((item) => [item.productId, item])),
    [items],
  );

  const registerMovement = async (
    input: StockMovementInput,
  ): Promise<RegisterMovementResult> => {
    // A quantidade é conferida antes de qualquer envio, com o estoque que a
    // tela está mostrando.
    const item = itemsByProductId.get(input.productId);
    const problem =
      item &&
      validateStockMovement(item.currentStock, input.type, input.quantity);
    if (item && problem) {
      return {
        status: 'error',
        message: describeProblem(problem, input, item),
      };
    }

    setSaving(true);
    try {
      const updated = await registerStockMovement(input);
      setOverview(
        (prev) =>
          prev && {
            ...prev,
            items: prev.items.map((stockItem) =>
              stockItem.productId === updated.productId ? updated : stockItem,
            ),
          },
      );
      // A linha muda na hora; os indicadores (críticos, entradas do dia)
      // vêm da busca nova, sem "carregando" na tela.
      load();
      return { status: 'saved', item: updated };
    } catch (err) {
      return { status: 'error', message: describeMovementError(err) };
    } finally {
      setSaving(false);
    }
  };

  return {
    items,
    itemsByProductId,
    suppliers: overview?.suppliers ?? NO_SUPPLIERS,
    locations: overview?.locations ?? NO_LOCATIONS,
    summary: overview?.summary ?? null,
    loading,
    error,
    reload,
    registerMovement,
    saving,
  };
}
