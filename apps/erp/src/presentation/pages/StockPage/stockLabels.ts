// Textos da tela de Estoque, no formato do Figma ("04 un", "-16 un p/ mín",
// "Hoje, 07:45", "98,4%"). Ficam fora dos componentes para os testes
// conferirem cada caso sem montar a tela.
import type {
  StockEntry,
  StockMovement,
  StockMovementRecordType,
} from '../../../domain/stock/stock.types.js';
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

/**
 * Os nomes da "Lista de Movimentações" (#180, protótipo da #176), na ordem
 * do filtro "Tipo".
 */
export const MOVEMENT_TYPE_LABELS: Record<StockMovementRecordType, string> = {
  purchase: 'Compra',
  return: 'Devolução de cliente',
  supplier_return: 'Devolução para fornecedor',
  sale: 'Venda PDV',
  adjustment: 'Ajuste manual',
  breakage: 'Quebra / Avaria',
  inventory: 'Inventário',
  initial: 'Estoque inicial',
};

/**
 * Entrada ou saída da movimentação gravada: "+50 un", "-2 un" e, no
 * inventário, a contagem com a diferença: "= 34 un (ajuste de -3 un)".
 */
export function formatRecordedQuantity(
  movement: Pick<
    StockMovement,
    'type' | 'previousStock' | 'resultingStock' | 'quantity'
  >,
  unit: string,
): string {
  const delta = movement.resultingStock - movement.previousStock;
  const signed = `${delta > 0 ? '+' : ''}${delta} ${unit}`;
  if (movement.type === 'inventory') {
    return delta === 0
      ? `= ${movement.resultingStock} ${unit} (sem diferença)`
      : `= ${movement.resultingStock} ${unit} (ajuste de ${signed})`;
  }
  return signed;
}

const moneyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** Centavos em reais: 1640 vira "R$ 16,40". */
export function formatCurrency(cents: number): string {
  // O Intl separa "R$" do número com espaço fixo; a tela usa o espaço comum.
  return moneyFormatter.format(cents / 100).replace(/ /g, ' ');
}

/** "24/10/2026" de um dia "AAAA-MM-DD", sem passar por fuso. */
export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return day && month && year ? `${day}/${month}/${year}` : dateKey;
}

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

/**
 * "Distrib. Elétrica (NF #4110)"; sem NF, só o fornecedor; sem fornecedor
 * (é opcional, #258), só "NF #4110".
 */
export function formatEntrySource(entry: StockEntry): string {
  const invoice = entry.invoiceNumber ? `NF #${entry.invoiceNumber}` : null;
  if (entry.supplierName && invoice)
    return `${entry.supplierName} (${invoice})`;
  return entry.supplierName ?? invoice ?? '—';
}

/**
 * "Recebido: NF-e #4412 • #4409". A NF é opcional na entrada: sem NF, o card
 * diz se entrou mercadoria sem nota ou se nada entrou.
 */
export function formatReceivedInvoices(
  invoiceNumbers: readonly string[],
  units: number,
): string {
  if (invoiceNumbers.length === 0) {
    return units > 0 ? 'Sem NF-e informada' : 'Nenhuma entrada hoje';
  }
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
