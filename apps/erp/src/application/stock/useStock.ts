import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  StockItem,
  StockLocation,
  StockMovementInput,
  StockMovementType,
  StockSummary,
  Supplier,
} from '../../domain/stock/stock.types.js';
import {
  isValidMinStock,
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
  updateStockMinimum,
} from '../../infrastructure/api/stockApi.js';
import {
  isNetworkError,
  NETWORK_ERROR_MESSAGE,
} from '../product/productSaveError.js';

export type RegisterMovementResult =
  { status: 'saved'; item: StockItem } | { status: 'error'; message: string };

/** Mesmo formato da movimentação: o item gravado ou a mensagem de erro. */
export type UpdateMinStockResult = RegisterMovementResult;

export const INVALID_MIN_STOCK_MESSAGE =
  'Informe o mínimo, um número inteiro a partir de zero.';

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
  /** Grava o mínimo do produto ("Alterar mínimo" do ⋮). */
  updateMinStock: (
    productId: string,
    minStock: number,
  ) => Promise<UpdateMinStockResult>;
  savingMinStock: boolean;
}

// Listas vazias fixas: sem elas, cada render antes da carga criaria uma
// lista nova, e um efeito que dependa delas rodaria de novo à toa.
const NO_SUPPLIERS: Supplier[] = [];
const NO_LOCATIONS: StockLocation[] = [];

// Quem tira do estoque, para o aviso de saída maior que o saldo.
const OUTFLOW_SUBJECTS: Record<StockMovementType, string> = {
  purchase: 'A compra',
  return: 'A devolução',
  adjustment: 'O ajuste',
  breakage: 'A quebra',
  inventory: 'O inventário',
};

/** "O ajuste não pode tirar mais do que o estoque atual (4 un)." */
export function describeExceedsStock(
  type: StockMovementType,
  item: Pick<StockItem, 'currentStock' | 'unit'>,
): string {
  return `${OUTFLOW_SUBJECTS[type]} não pode tirar mais do que o estoque atual (${item.currentStock} ${item.unit}).`;
}

function describeProblem(
  problem: StockMovementProblem,
  input: StockMovementInput,
  item: StockItem,
): string {
  if (problem === 'exceedsStock') return describeExceedsStock(input.type, item);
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

function describeMinStockError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (hasBackendStatus(error, HTTP_STATUS.NOT_FOUND)) {
    return 'Este produto não está mais cadastrado. Atualize a lista e tente novamente.';
  }
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return 'O servidor recusou o mínimo. Confira o valor e tente novamente.';
  }
  return 'Não foi possível alterar o mínimo. Tente novamente.';
}

export function useStock(): UseStockResult {
  const [overview, setOverview] = useState<StockOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingMinStock, setSavingMinStock] = useState(false);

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

  // A linha muda na hora; os indicadores (críticos, entradas do dia) vêm da
  // busca nova, sem "carregando" na tela.
  function replaceItem(updated: StockItem) {
    setOverview(
      (prev) =>
        prev && {
          ...prev,
          items: prev.items.map((stockItem) =>
            stockItem.productId === updated.productId ? updated : stockItem,
          ),
        },
    );
    load();
  }

  const registerMovement = async (
    input: StockMovementInput,
  ): Promise<RegisterMovementResult> => {
    // A quantidade é conferida antes de qualquer envio, com o estoque que a
    // tela está mostrando.
    const item = itemsByProductId.get(input.productId);
    const problem =
      item &&
      validateStockMovement(
        item.currentStock,
        input.type,
        input.quantity,
        input.direction,
      );
    if (item && problem) {
      return {
        status: 'error',
        message: describeProblem(problem, input, item),
      };
    }

    setSaving(true);
    try {
      const updated = await registerStockMovement(input);
      replaceItem(updated);
      return { status: 'saved', item: updated };
    } catch (err) {
      return { status: 'error', message: describeMovementError(err) };
    } finally {
      setSaving(false);
    }
  };

  const updateMinStock = async (
    productId: string,
    minStock: number,
  ): Promise<UpdateMinStockResult> => {
    // Valor inválido nem sai da tela.
    if (!isValidMinStock(minStock)) {
      return { status: 'error', message: INVALID_MIN_STOCK_MESSAGE };
    }

    setSavingMinStock(true);
    try {
      const updated = await updateStockMinimum(productId, minStock);
      replaceItem(updated);
      return { status: 'saved', item: updated };
    } catch (err) {
      return { status: 'error', message: describeMinStockError(err) };
    } finally {
      setSavingMinStock(false);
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
    updateMinStock,
    savingMinStock,
  };
}
