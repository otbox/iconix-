import type {
  StockEntryBatchInput,
  StockItem,
  StockLocation,
  StockMovement,
  StockBalanceImpact,
  StockMovementInput,
  StockMovementsQuery,
  StockSummary,
} from '../../domain/stock/stock.types.js';
import { requestBackend } from './backendApi.js';

const STOCK_PATH = '/api/v1/stock';
const STOCK_MOVEMENTS_PATH = '/api/v1/stock/movements';
const STOCK_ENTRY_BATCH_PATH = '/api/v1/stock/movements/batch';
const STOCK_IMPACT_PATH = '/api/v1/stock/movements/impact';
const STOCK_SUMMARY_PATH = '/api/v1/stock/summary';
const STOCK_LOCATIONS_PATH = '/api/v1/stock/locations';

/** Tudo o que a tela de estoque carrega de uma vez. */
export interface StockOverview {
  items: StockItem[];
  locations: StockLocation[];
  summary: StockSummary;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await requestBackend(path);
  return (await res.json()) as T;
}

export function fetchStockItems(): Promise<StockItem[]> {
  return getJson(STOCK_PATH);
}

export function fetchStockLocations(): Promise<StockLocation[]> {
  return getJson(STOCK_LOCATIONS_PATH);
}

// Só os filtros preenchidos vão na URL.
function withQuery(path: string, query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

/** Movimentações da mais nova para a mais antiga, com os filtros dados. */
export function fetchStockMovements(
  query: StockMovementsQuery = {},
): Promise<StockMovement[]> {
  return getJson(withQuery(STOCK_MOVEMENTS_PATH, query));
}

/** "Impacto no Balanço" do período, valores em centavos (#180). */
export function fetchBalanceImpact(period: {
  from?: string;
  to?: string;
}): Promise<StockBalanceImpact> {
  return getJson(withQuery(STOCK_IMPACT_PATH, period));
}

export function fetchStockSummary(): Promise<StockSummary> {
  return getJson(STOCK_SUMMARY_PATH);
}

export async function fetchStockOverview(): Promise<StockOverview> {
  const [items, locations, summary] = await Promise.all([
    fetchStockItems(),
    fetchStockLocations(),
    fetchStockSummary(),
  ]);
  return { items, locations, summary };
}

/** Registra a movimentação e devolve o estoque do produto atualizado. */
export async function registerStockMovement(
  input: StockMovementInput,
): Promise<StockItem> {
  const res = await requestBackend(STOCK_MOVEMENTS_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return (await res.json()) as StockItem;
}

/**
 * Entrada por leitura (#308): todos os produtos numa transação. Devolve o
 * estoque de cada produto atualizado; um produto que não existe dá 404 e
 * nada é gravado.
 */
export async function registerStockEntryBatch(
  input: StockEntryBatchInput,
): Promise<StockItem[]> {
  const res = await requestBackend(STOCK_ENTRY_BATCH_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return (await res.json()) as StockItem[];
}

/** Grava o mínimo do produto e devolve o estoque dele atualizado. */
export async function updateStockMinimum(
  productId: string,
  minStock: number,
): Promise<StockItem> {
  const res = await requestBackend(
    `${STOCK_PATH}/${encodeURIComponent(productId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ minStock }),
    },
  );
  return (await res.json()) as StockItem;
}
