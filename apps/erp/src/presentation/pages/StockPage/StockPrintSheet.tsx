import { createPortal } from 'react-dom';
import {
  formatBarcode,
  formatSku,
} from '../../../domain/product/productCodes.js';
import styles from './StockPrintSheet.module.css';
import {
  formatDayAndTime,
  formatEntrySource,
  formatUnits,
  pluralize,
  SITUATION_LABELS,
} from './stockLabels.js';
import type { StockRow } from './stockRows.js';

type StockPrintSheetProps = {
  rows: readonly StockRow[];
  now: Date;
};

// Folha do "Imprimir": uma tabela simples, em preto e branco, das linhas
// marcadas ou filtradas. Fica direto no <body> e só existe enquanto a
// janela de impressão está aberta; o CSS de impressão esconde o resto do
// ERP. O Figma não desenha a folha.
export function StockPrintSheet({ rows, now }: StockPrintSheetProps) {
  return createPortal(
    <div className={styles.sheet} data-print-sheet>
      <h1 className={styles.title}>Gestão de Estoque</h1>
      <p className={styles.subtitle}>
        {pluralize(rows.length, 'produto', 'produtos')} • impresso em{' '}
        {now.toLocaleString('pt-BR', {
          dateStyle: 'short',
          timeStyle: 'short',
        })}
      </p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>SKU</th>
            <th>Produto</th>
            <th>EAN</th>
            <th>Local</th>
            <th>Situação</th>
            <th>Estoque</th>
            <th>Mín.</th>
            <th>Ideal</th>
            <th>Última entrada</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ product, extras, stock, situation }) => (
            <tr key={product.id}>
              <td>{formatSku(extras.sku)}</td>
              <td>{product.name}</td>
              <td>{formatBarcode(extras.barcode)}</td>
              <td>
                {[stock.location, stock.sublocation]
                  .filter(Boolean)
                  .join(' • ') || '—'}
              </td>
              <td>{SITUATION_LABELS[situation]}</td>
              <td>{formatUnits(stock.currentStock, stock.unit)}</td>
              <td>{formatUnits(stock.minStock, stock.unit)}</td>
              <td>{formatUnits(stock.idealStock, stock.unit)}</td>
              <td>
                {stock.lastEntry
                  ? `${formatDayAndTime(stock.lastEntry.date, now)} • ${formatEntrySource(stock.lastEntry)}`
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body,
  );
}
