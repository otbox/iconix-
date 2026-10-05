import type { CsvRow } from '../../../infrastructure/browser/downloadCsv.js';
import { SITUATION_LABELS } from './stockLabels.js';
import type { StockRow } from './stockRows.js';

const HEADER: CsvRow = [
  'SKU',
  'EAN',
  'Produto',
  'Categoria',
  'Situação',
  'Local',
  'Sublocal',
  'Estoque atual',
  'Mínimo',
  'Ideal',
  'Unidade',
  'Última entrada',
  'Fornecedor',
  'NF',
];

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Planilha do "Exportar": as colunas da tabela, uma linha por produto. */
export function buildStockCsv(rows: readonly StockRow[]): CsvRow[] {
  return [
    HEADER,
    ...rows.map(({ product, extras, stock, situation }) => [
      extras.sku,
      extras.barcode,
      product.name,
      product.category,
      SITUATION_LABELS[situation],
      stock.location,
      stock.sublocation,
      stock.currentStock,
      stock.minStock,
      stock.idealStock,
      stock.unit,
      stock.lastEntry ? formatDateTime(stock.lastEntry.date) : null,
      stock.lastEntry?.supplierName,
      stock.lastEntry?.invoiceNumber,
    ]),
  ];
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** "estoque-2026-10-05.csv", com o dia no fuso de quem exporta. */
export function getStockCsvFileName(now: Date): string {
  return `estoque-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.csv`;
}
