// Textos da tela de Estoque, no formato do Figma ("04 un", "-16 un p/ mín",
// "Hoje, 07:45", "98,4%"). Ficam fora dos componentes para os testes
// conferirem cada caso sem montar a tela.
import type { StockEntry } from '../../../domain/stock/stock.types.js';
import type { MovementCategory } from '../../../domain/stock/stockBalance.js';
import type {
  StockLevel,
  StockSituation,
} from '../../../domain/stock/stockRules.js';
import type { BadgeVariant } from '../../components/Badge/Badge.js';
import type { StockQuantityTone } from '../../components/StockQuantityPill/StockQuantityPill.js';

/** O selo vem em caixa alta pelo CSS; o leitor de tela lê a palavra. */
export const SITUATION_LABELS: Record<StockSituation, string> = {
  critical: 'Crítico',
  warning: 'Atenção',
  normal: 'Normal',
};

export const SITUATION_BADGES: Record<StockSituation, BadgeVariant> = {
  critical: 'critical',
  warning: 'attention',
  normal: 'normal',
};

export const SITUATION_TONES: Record<StockSituation, StockQuantityTone> = {
  critical: 'critical',
  warning: 'attention',
  normal: 'normal',
};

/** Os tipos na lista de movimentações, como no v2 do Figma. */
export const MOVEMENT_CATEGORY_LABELS: Record<MovementCategory, string> = {
  purchase: 'Compra com NF-e',
  customerReturn: 'Devolução de cliente',
  supplierReturn: 'Devolução para fornecedor',
  adjustment: 'Ajuste manual',
  breakage: 'Quebra / Avaria',
  inventory: 'Inventário',
  sale: 'Venda PDV',
};

/** Pílula de estoque com dois dígitos, como no Figma: "04 un", "18 un". */
export function formatStockQuantity(quantity: number, unit: string): string {
  return `${String(quantity).padStart(2, '0')} ${unit}`;
}

/** Mínimo e ideal: "20 un". */
export function formatUnits(quantity: number, unit: string): string {
  return `${quantity} ${unit}`;
}

function formatSigned(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

/**
 * Legenda embaixo da pílula. CRÍTICO e ATENÇÃO dizem quanto falta ou sobra
 * até o mínimo ("-16 un p/ mín", "+2 un p/ mín"); o NORMAL diz o quanto
 * está perto do ideal.
 */
export function getLevelCaption(
  level: StockLevel,
  distanceToMinimum: number,
  unit: string,
): string {
  switch (level) {
    case 'critical':
      // Crítico sem faltar nada até o mínimo é o produto zerado com mínimo
      // zero: "0 un p/ mín" não diria nada.
      return distanceToMinimum < 0
        ? `${distanceToMinimum} ${unit} p/ mín`
        : 'Sem estoque';
    case 'warning':
      return distanceToMinimum > 0
        ? `${formatSigned(distanceToMinimum)} ${unit} p/ mín`
        : 'No mínimo';
    case 'aboveMinimum':
      return 'Acima do mín';
    case 'regular':
      return 'Regular';
    case 'healthy':
      return 'Saudável';
  }
}

function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Dias de calendário entre as datas; o arredondamento absorve o dia de 23 ou
// 25 horas da troca de horário de verão.
function daysBefore(date: Date, now: Date): number {
  return Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
}

function parseDate(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "Hoje, 07:45", "Ontem, 16:20" ou "28/05/2024", como na Última entrada. */
export function formatDayAndTime(iso: string, now: Date): string {
  const date = parseDate(iso);
  if (!date) return '—';
  const days = daysBefore(date, now);
  if (days === 0) return `Hoje, ${formatTime(date)}`;
  if (days === 1) return `Ontem, ${formatTime(date)}`;
  return date.toLocaleDateString('pt-BR');
}

/** "há 3 dias", como em "Último balanço físico há 3 dias". */
export function formatDaysAgo(iso: string, now: Date): string {
  const date = parseDate(iso);
  if (!date) return '—';
  const days = daysBefore(date, now);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  return `há ${days} dias`;
}

/** "Distrib. Elétrica (NF #4110)"; sem NF, só o fornecedor. */
export function formatEntrySource(entry: StockEntry): string {
  return entry.invoiceNumber
    ? `${entry.supplierName} (NF #${entry.invoiceNumber})`
    : entry.supplierName;
}

/** "Recebido: NF-e #4412 • #4409". */
export function formatReceivedInvoices(
  invoiceNumbers: readonly string[],
): string {
  if (invoiceNumbers.length === 0) return 'Nenhuma NF recebida hoje';
  return `Recebido: NF-e ${invoiceNumbers.map((number) => `#${number}`).join(' • ')}`;
}

export function pluralize(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** "98,4%". */
export function formatPercent(value: number): string {
  return `${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

/**
 * Unidades que a movimentação pôs ou tirou: "+56 un" na entrada, "-2 un" na
 * saída e "0 un" no inventário que bateu com o sistema.
 */
export function formatMovementQuantity(units: number, unit: string): string {
  return `${formatSigned(units)} ${unit}`;
}

/** "= 34 un": no inventário, a quantidade contada vira o estoque. */
export function formatInventoryCount(counted: number, unit: string): string {
  return `= ${counted} ${unit}`;
}

function formatAmount(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** "R$ 14.820,50", sem sinal, como nos cards do impacto no balanço. */
export function formatCost(cents: number): string {
  return `R$ ${formatAmount(Math.abs(cents))}`;
}

/** Valor ao custo com o sentido: "+R$ 82,00" na entrada, "-R$ 16,40" na saída. */
export function formatSignedCost(cents: number): string {
  if (cents === 0) return formatCost(0);
  return `${cents > 0 ? '+' : '-'}${formatCost(cents)}`;
}
