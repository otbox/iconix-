import { useEffect, useRef } from 'react';
import {
  formatBarcode,
  formatCode,
} from '../../../domain/product/productCodes.js';
import { getDistanceToMinimum } from '../../../domain/stock/stockRules.js';
import { Badge } from '../../components/Badge/Badge.js';
import { StockQuantityPill } from '../../components/StockQuantityPill/StockQuantityPill.js';
import type { PageSelectionState } from '../../hooks/useRowSelection.js';
import { StockActionButtons } from './StockActionButtons.js';
import { IconBox, IconShelf } from './StockIcons.js';
import {
  formatDayAndTime,
  formatEntrySource,
  formatStockQuantity,
  formatUnits,
  getLevelCaption,
  SITUATION_BADGES,
  SITUATION_LABELS,
  SITUATION_TONES,
} from './stockLabels.js';
import { StockProductPhoto } from './StockProductPhoto.js';
import type { StockRow, StockRowActions } from './stockRows.js';
import styles from './StockTable.module.css';

const COLUMN_COUNT = 8;

type StockTableRowProps = {
  row: StockRow;
  selected: boolean;
  onToggle: (productId: string) => void;
  actions: StockRowActions;
  now: Date;
};

function StockTableRow({
  row,
  selected,
  onToggle,
  actions,
  now,
}: StockTableRowProps) {
  const { product, stock, level, situation } = row;
  return (
    // A linha recebe foco para o atalho "Espaço Selecionar" marcá-la (veja
    // useShortcuts); o atributo diz à página qual produto é.
    <tr
      className={`${styles.row}${selected ? ` ${styles.selected}` : ''}`}
      tabIndex={0}
      data-stock-row={product.id}
    >
      <td className={styles.checkboxCell}>
        <input
          type="checkbox"
          className={styles.checkbox}
          checked={selected}
          onChange={() => onToggle(product.id)}
          aria-label={`Selecionar ${product.name}`}
        />
      </td>

      <td>
        <div className={styles.productCell}>
          <StockProductPhoto
            key={product.imageUrl}
            imageUrl={product.imageUrl}
            className={styles.thumb}
            placeholderClassName={styles.thumbPlaceholder}
          />
          <div className={styles.productInfo}>
            <div className={styles.productTitle}>
              <span className={styles.productName}>{product.name}</span>
              <Badge variant={SITUATION_BADGES[situation]}>
                {SITUATION_LABELS[situation]}
              </Badge>
            </div>
            <div className={styles.productMeta}>
              <span className={styles.code}>{formatCode(product.code)}</span>
              <span className={styles.metaSep} aria-hidden="true">
                •
              </span>
              <span>EAN: {formatBarcode(product.barcode)}</span>
              <span className={styles.metaSep} aria-hidden="true">
                •
              </span>
              <span className={styles.category}>{product.category}</span>
            </div>
          </div>
        </div>
      </td>

      <td>
        <div className={styles.location}>
          <span className={styles.locationIcon} aria-hidden="true">
            <IconShelf />
          </span>
          <div>
            <div className={styles.locationName}>{stock.location ?? '—'}</div>
            {stock.sublocation && (
              <div className={styles.secondary}>{stock.sublocation}</div>
            )}
          </div>
        </div>
      </td>

      <td className={styles.center}>
        <StockQuantityPill
          tone={SITUATION_TONES[situation]}
          caption={getLevelCaption(
            level,
            getDistanceToMinimum(stock),
            stock.unit,
          )}
        >
          {formatStockQuantity(stock.currentStock, stock.unit)}
        </StockQuantityPill>
      </td>

      <td className={`${styles.center} ${styles.minimum}`}>
        {formatUnits(stock.minStock, stock.unit)}
      </td>
      <td className={`${styles.center} ${styles.ideal}`}>
        {formatUnits(stock.idealStock, stock.unit)}
      </td>

      <td>
        {stock.lastEntry ? (
          <>
            <div className={styles.entryDate}>
              {formatDayAndTime(stock.lastEntry.date, now)}
            </div>
            <div className={styles.secondary}>
              {formatEntrySource(stock.lastEntry)}
            </div>
          </>
        ) : (
          <div className={styles.secondary}>Sem entrada registrada</div>
        )}
      </td>

      <td>
        <StockActionButtons
          row={row}
          actions={actions}
          className={styles.actions}
          buttonClassName={styles.actionButton}
        />
      </td>
    </tr>
  );
}

type StockTableProps = {
  rows: readonly StockRow[];
  // No celular os produtos viram cartões e a tabela só fica escondida: os
  // avisos de carregando, erro e lista vazia continuam vindo dela.
  hidden: boolean;
  loading: boolean;
  error: string | null;
  emptyMessage: string;
  isSelected: (productId: string) => boolean;
  onToggle: (productId: string) => void;
  onTogglePage: () => void;
  pageState: PageSelectionState;
  actions: StockRowActions;
  now: Date;
};

export function StockTable({
  rows,
  hidden,
  loading,
  error,
  emptyMessage,
  isSelected,
  onToggle,
  onTogglePage,
  pageState,
  actions,
  now,
}: StockTableProps) {
  // O traço da caixa "marcar todos" (parte da página marcada) só existe pela
  // propriedade do DOM, não por atributo.
  const pageCheckboxRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (pageCheckboxRef.current) {
      pageCheckboxRef.current.indeterminate = pageState === 'some';
    }
  }, [pageState]);

  const showRows = !loading && !error && rows.length > 0;

  return (
    <table className={styles.table} hidden={hidden}>
      <thead>
        <tr>
          <th className={styles.checkboxCell}>
            <input
              ref={pageCheckboxRef}
              type="checkbox"
              className={styles.checkbox}
              checked={pageState === 'all'}
              disabled={!showRows}
              onChange={onTogglePage}
              aria-label="Selecionar todos desta página"
            />
          </th>
          <th className={styles.colProduct}>Produto &amp; Código</th>
          <th className={styles.colLocation}>Localização</th>
          <th className={`${styles.center} ${styles.colStock}`}>
            Estoque atual
          </th>
          <th className={styles.center}>Mínimo</th>
          <th className={styles.center}>Ideal</th>
          <th className={styles.colEntry}>Última entrada</th>
          <th className={styles.actionsHeader}>Ações</th>
        </tr>
      </thead>
      <tbody>
        {loading && (
          <tr className={styles.stateRow}>
            <td colSpan={COLUMN_COUNT}>
              <span className={styles.stateIcon}>
                <IconBox />
              </span>
              Carregando estoque...
            </td>
          </tr>
        )}
        {!loading && error && (
          <tr className={styles.stateRow}>
            <td colSpan={COLUMN_COUNT}>
              <p role="alert" className={styles.error}>
                {error}
              </p>
            </td>
          </tr>
        )}
        {!loading && !error && rows.length === 0 && (
          <tr className={styles.stateRow}>
            <td colSpan={COLUMN_COUNT}>
              <span className={styles.stateIcon}>
                <IconBox />
              </span>
              {emptyMessage}
            </td>
          </tr>
        )}
        {showRows &&
          rows.map((row) => (
            <StockTableRow
              key={row.product.id}
              row={row}
              selected={isSelected(row.product.id)}
              onToggle={onToggle}
              actions={actions}
              now={now}
            />
          ))}
      </tbody>
    </table>
  );
}
