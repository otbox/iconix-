import { type RefObject, useEffect, useId, useRef, useState } from 'react';
import { useStockMovements } from '../../../application/stock/useStockMovements.js';
import type {
  StockMovement,
  Supplier,
} from '../../../domain/stock/stock.types.js';
import { keepTabInside } from '../../components/ProductModal/keepTabInside.js';
import { IconClose } from './StockIcons.js';
import styles from './StockMovementsDialog.module.css';
import {
  formatDayAndTime,
  formatEntrySource,
  formatMovementQuantity,
  MOVEMENT_TYPE_LABELS,
} from './stockLabels.js';
import type { StockRow } from './stockRows.js';

// Uma lista longa não ajuda a conferir o dia: ficam as mais recentes.
const MAX_MOVEMENTS = 50;

type StockMovementsDialogProps = {
  /** Produto do "Ver movimentações"; null lista todos (botão e F7). */
  row: StockRow | null;
  rowsById: ReadonlyMap<string, StockRow>;
  suppliers: readonly Supplier[];
  now: Date;
  onClose: () => void;
  /** Recebe o foco ao fechar quando quem abriu não está mais na tela. */
  fallbackFocusRef: RefObject<HTMLElement | null>;
};

function describeSource(
  movement: StockMovement,
  suppliers: readonly Supplier[],
): string | null {
  if (movement.reason) return `Motivo: ${movement.reason}`;
  // O nome digitado (#258) ou, sem ele, o da lista do backend.
  const supplierName =
    movement.supplierName ||
    suppliers.find((item) => item.id === movement.supplierId)?.name ||
    null;
  const invoice = movement.invoiceNumber
    ? `NF #${movement.invoiceNumber}`
    : null;
  if (supplierName && invoice) return `${supplierName} (${invoice})`;
  return supplierName ?? invoice;
}

// "Movimentações" e F7 (o chip "F7 Movimentações" da barra de atalhos) abrem esta lista. O Figma não desenha
// a tela: é uma lista simples das movimentações registradas, da mais nova
// para a mais antiga, com o tipo, a quantidade, o estoque antes e depois e
// a NF ou o motivo. O registro em si fica no painel Nova Entrada (#134).
export function StockMovementsDialog({
  row,
  rowsById,
  suppliers,
  now,
  onClose,
  fallbackFocusRef,
}: StockMovementsDialogProps) {
  const { movements, loading, error } = useStockMovements();
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  // Quem abriu a lista, guardado na montagem, para o foco voltar a ele.
  const [trigger] = useState(() => document.activeElement);

  // Aberta pelo F7, não havia botão em foco (o foco estava na página): ele
  // vai para o título da página, e não se perde.
  useEffect(() => {
    // O título da página não sai da tela enquanto a lista está aberta.
    const fallback = fallbackFocusRef.current;
    dialogRef.current?.focus();
    return () => {
      const canReturn =
        trigger instanceof HTMLElement &&
        trigger !== document.body &&
        trigger.isConnected;
      if (canReturn) trigger.focus();
      else fallback?.focus();
    };
  }, [trigger, fallbackFocusRef]);

  const shown = (
    row
      ? movements.filter((movement) => movement.productId === row.product.id)
      : movements
  ).slice(0, MAX_MOVEMENTS);

  function renderBody() {
    if (loading) {
      return <p className={styles.state}>Carregando movimentações...</p>;
    }
    if (error) {
      return (
        <p role="alert" className={`${styles.state} ${styles.error}`}>
          {error}
        </p>
      );
    }
    if (shown.length === 0) {
      return (
        <p className={styles.state}>
          Nenhuma movimentação registrada ainda. As entradas, devoluções,
          ajustes e balanços aparecem aqui.
        </p>
      );
    }
    return (
      <ol className={styles.list}>
        {shown.map((movement) => {
          const movementRow = rowsById.get(movement.productId);
          const unit = movementRow?.stock.unit ?? 'un';
          const source = describeSource(movement, suppliers);
          return (
            <li key={movement.id} className={styles.item}>
              <div className={styles.itemTop}>
                <span className={styles.type}>
                  {MOVEMENT_TYPE_LABELS[movement.type]}
                </span>
                <span className={styles.quantity}>
                  {formatMovementQuantity(
                    movement.type,
                    movement.quantity,
                    unit,
                  )}
                </span>
              </div>
              {!row && (
                <div className={styles.product}>
                  {movementRow?.product.name ?? 'Produto fora da lista'}
                </div>
              )}
              <div className={styles.details}>
                <span>{formatDayAndTime(movement.createdAt, now)}</span>
                <span>
                  Estoque: {movement.previousStock} → {movement.resultingStock}{' '}
                  {unit}
                </span>
                {source && <span>{source}</span>}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <div
      className={styles.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
            return;
          }
          if (dialogRef.current) keepTabInside(e, dialogRef.current);
        }}
      >
        <header className={styles.header}>
          <div>
            <h2 id={titleId} className={styles.title}>
              Movimentações
            </h2>
            <p id={descriptionId} className={styles.subtitle}>
              {row
                ? row.product.name
                : 'Últimas entradas, devoluções, ajustes e balanços'}
            </p>
          </div>
          <button
            type="button"
            className={styles.close}
            aria-label="Fechar"
            onClick={onClose}
          >
            <IconClose />
          </button>
        </header>

        {row && (
          <p className={styles.lastEntry}>
            Última entrada:{' '}
            {row.stock.lastEntry
              ? `${formatDayAndTime(row.stock.lastEntry.date, now)} • ${formatEntrySource(row.stock.lastEntry)}`
              : 'nenhuma registrada'}
          </p>
        )}

        <div className={styles.body}>{renderBody()}</div>
      </div>
    </div>
  );
}
