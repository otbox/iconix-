import type { PaymentMethod, SalesFilters } from './sale.types.js';

// Período e filtros do Histórico de Vendas. As datas são dias da loja
// (AAAA-MM-DD, inclusivos), contados no relógio do navegador, que fica na
// loja.

export type PeriodPreset = 'today' | 'last7' | 'month' | 'custom';

/** Chaves do endereço: /historico-de-vendas?de=…&ate=…&produto=…&pagina=… */
export const SALES_SEARCH_KEYS = {
  from: 'de',
  to: 'ate',
  productId: 'produto',
  page: 'pagina',
  sale: 'venda',
} as const;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const PAYMENT_LABELS: Record<PaymentMethod, string> = { cash: 'Dinheiro' };

/** "Dinheiro"; uma forma que o ERP ainda não conhece aparece como veio. */
export function paymentMethodLabel(method: string): string {
  return PAYMENT_LABELS[method as PaymentMethod] ?? method;
}

/** Dia local no formato AAAA-MM-DD. */
export function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** AAAA-MM-DD de um dia que existe no calendário (recusa 2026-02-30). */
export function isDateKey(value: string): boolean {
  if (!DATE_KEY.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return toDateKey(date) === value;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Os atalhos de período: Hoje, 7 dias (com hoje) e Mês (do dia 1 até hoje). */
export function presetPeriod(
  preset: Exclude<PeriodPreset, 'custom'>,
  now: Date,
): { from: string; to: string } {
  const today = toDateKey(now);
  if (preset === 'last7')
    return { from: toDateKey(addDays(now, -6)), to: today };
  if (preset === 'month') {
    return {
      from: toDateKey(new Date(now.getFullYear(), now.getMonth(), 1)),
      to: today,
    };
  }
  return { from: today, to: today };
}

/** Qual atalho o período escolhido é; "custom" quando não é nenhum. */
export function detectPreset(
  period: { from: string; to: string },
  now: Date,
): PeriodPreset {
  const presets = ['today', 'last7', 'month'] as const;
  return (
    presets.find((preset) => {
      const candidate = presetPeriod(preset, now);
      return candidate.from === period.from && candidate.to === period.to;
    }) ?? 'custom'
  );
}

export function defaultSalesFilters(now: Date): SalesFilters {
  return { ...presetPeriod('today', now), productId: null, page: 1 };
}

/**
 * Filtros lidos do endereço. Data inválida, ou de depois de até, volta para
 * hoje: um link velho ou digitado errado abre a tela, não um erro.
 */
export function parseSalesFilters(
  params: URLSearchParams,
  now: Date,
): SalesFilters {
  const defaults = defaultSalesFilters(now);
  const rawFrom = params.get(SALES_SEARCH_KEYS.from);
  const rawTo = params.get(SALES_SEARCH_KEYS.to);
  const from = rawFrom && isDateKey(rawFrom) ? rawFrom : null;
  const to = rawTo && isDateKey(rawTo) ? rawTo : null;
  let period = { from: defaults.from, to: defaults.to };
  if (from || to) {
    const first = from ?? (to as string);
    const last = to ?? (from as string);
    if (first <= last) period = { from: first, to: last };
  }

  const page = Number(params.get(SALES_SEARCH_KEYS.page));
  return {
    ...period,
    productId: params.get(SALES_SEARCH_KEYS.productId) || null,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** O endereço dos filtros, sem o que já é o padrão (hoje, página 1). */
export function salesFiltersToSearch(
  filters: SalesFilters,
  now: Date,
): URLSearchParams {
  const params = new URLSearchParams();
  if (detectPreset(filters, now) !== 'today') {
    params.set(SALES_SEARCH_KEYS.from, filters.from);
    params.set(SALES_SEARCH_KEYS.to, filters.to);
  }
  if (filters.productId) {
    params.set(SALES_SEARCH_KEYS.productId, filters.productId);
  }
  if (filters.page > 1)
    params.set(SALES_SEARCH_KEYS.page, String(filters.page));
  return params;
}

/** "17/11/2026" a partir de AAAA-MM-DD. */
export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return `${day}/${month}/${year}`;
}
