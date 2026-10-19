// Regras da lista de movimentações e do impacto no balanço (task #180) que
// não dependem de React: período, filtros e o que cada linha mostra. Ficam
// fora do componente para os testes conferirem cada caso sem montar a tela.
import type { StockMovement } from '../../../domain/stock/stock.types.js';
import {
  getMovementCategory,
  getMovementUnits,
  getMovementValue,
  type MovementCategory,
} from '../../../domain/stock/stockBalance.js';
import { toComparableText } from '../../../domain/text/comparableText.js';
import type { StockRow } from './stockRows.js';

/** Período do impacto e da lista. */
export type MovementPeriod = 'today' | '7d' | '30d' | 'month' | 'all';

export const MOVEMENT_PERIODS: readonly {
  value: MovementPeriod;
  label: string;
}[] = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: 'month', label: 'Este mês' },
  { value: 'all', label: 'Todo o período' },
];

/** O v2 do Figma abre o impacto em "Últimos 30 dias". */
export const DEFAULT_MOVEMENT_PERIOD: MovementPeriod = '30d';

/**
 * Cards do "Impacto no Balanço de Estoque". O v2 do Figma desenha duas
 * versões: a da lista (entradas, perdas e vendas do PDV) e a do estado vazio
 * (impacto líquido, itens movimentados e entradas fiscais). Fica a da lista,
 * com o saldo líquido no cabeçalho; trocar aqui muda a tela inteira. A venda
 * só aparece se o PO confirmar a venda como movimentação.
 */
export const BALANCE_CARDS = ['entries', 'losses', 'sales'] as const;
export type BalanceCard = (typeof BALANCE_CARDS)[number];

/** Linhas por página, como o "Linhas por página: 10" do v2. */
export const MOVEMENTS_PAGE_SIZE = 10;

/** "AAAA-MM-DD" do dia, no fuso do navegador. */
export function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Primeiro dia do período ("AAAA-MM-DD"); null em "Todo o período". */
export function getPeriodStart(
  period: MovementPeriod,
  now: Date,
): string | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (period) {
    case 'today':
      return toDateKey(today);
    case '7d':
    case '30d': {
      // "Últimos 7 dias" conta hoje: de 6 dias atrás até hoje.
      const days = period === '7d' ? 7 : 30;
      const start = new Date(today);
      start.setDate(start.getDate() - (days - 1));
      return toDateKey(start);
    }
    case 'month':
      return toDateKey(new Date(now.getFullYear(), now.getMonth(), 1));
    case 'all':
      return null;
  }
}

function formatDateKey(key: string): string {
  const [year, month, day] = key.split('-');
  return `${day}/${month}/${year}`;
}

/** "06/09/2026 a 05/10/2026", ao lado do período; null em "Todo o período". */
export function describePeriodRange(
  period: MovementPeriod,
  now: Date,
): string | null {
  const start = getPeriodStart(period, now);
  if (!start) return null;
  const end = toDateKey(now);
  return start === end
    ? formatDateKey(end)
    : `${formatDateKey(start)} a ${formatDateKey(end)}`;
}

export interface MovementFilters {
  period: MovementPeriod;
  /** Null: todos os tipos. */
  category: MovementCategory | null;
  /** Produto, SKU, EAN, NF ou motivo. */
  search: string;
}

export const DEFAULT_MOVEMENT_FILTERS: MovementFilters = {
  period: DEFAULT_MOVEMENT_PERIOD,
  category: null,
  search: '',
};

/** Uma movimentação como a lista a mostra, já com o produto e o valor. */
export interface MovementView {
  movement: StockMovement;
  category: MovementCategory;
  /** Unidades que entraram (positivo) ou saíram (negativo). */
  units: number;
  /** Valor ao custo, com o sinal das unidades; null sem custo conhecido. */
  value: number | null;
  /** Null quando o produto saiu do cadastro (o histórico continua). */
  row: StockRow | null;
}

/**
 * Custo unitário da movimentação: o que foi gravado nela (o painel manda o
 * custo do produto por padrão) ou, sem ele, o custo atual do produto.
 */
export function getMovementUnitCost(
  movement: StockMovement,
  row: StockRow | null,
): number | null {
  return movement.unitCost ?? row?.product.costPrice ?? null;
}

export function toMovementView(
  movement: StockMovement,
  rowsById: ReadonlyMap<string, StockRow>,
): MovementView {
  const row = rowsById.get(movement.productId) ?? null;
  return {
    movement,
    category: getMovementCategory(movement),
    units: getMovementUnits(movement),
    value: getMovementValue(movement, getMovementUnitCost(movement, row)),
    row,
  };
}

function matchesSearch(view: MovementView, query: string): boolean {
  const { movement, row } = view;
  const texts = [
    row?.product.name,
    row?.extras.sku,
    row?.extras.barcode,
    movement.invoiceNumber,
    movement.reason,
  ];
  return texts.some(
    (text) => text != null && toComparableText(text).includes(query),
  );
}

/** Aplica o período, o tipo e a busca; a ordem de chegada é mantida. */
export function filterMovements(
  views: readonly MovementView[],
  filters: MovementFilters,
  now: Date,
): MovementView[] {
  const start = getPeriodStart(filters.period, now);
  const query = toComparableText(filters.search.trim().replace(/^#/, ''));
  return views.filter(
    (view) =>
      (start === null || view.movement.date >= start) &&
      (filters.category === null || view.category === filters.category) &&
      (!query || matchesSearch(view, query)),
  );
}

export function hasActiveMovementFilters(filters: MovementFilters): boolean {
  return (
    filters.period !== DEFAULT_MOVEMENT_PERIOD ||
    filters.category !== null ||
    filters.search.trim() !== ''
  );
}

/** Parte do estoque que o valor representa, em %: "0,82% do estoque". */
export function getShareOfStockValue(
  value: number,
  rows: readonly StockRow[],
): number | null {
  const stockValue = rows.reduce(
    (sum, row) =>
      sum + Math.max(0, row.stock.currentStock) * row.product.costPrice,
    0,
  );
  return stockValue > 0 ? (value / stockValue) * 100 : null;
}
