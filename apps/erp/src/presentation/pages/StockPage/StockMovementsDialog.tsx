import {
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useStockMovements } from '../../../application/stock/useStockMovements.js';
import { formatSku } from '../../../domain/product/productCodes.js';
import type {
  StockMovement,
  Supplier,
} from '../../../domain/stock/stock.types.js';
import {
  getBalanceImpact,
  type MovementCategory,
} from '../../../domain/stock/stockBalance.js';
import { Button } from '../../components/Button/Button.js';
import { Pagination } from '../../components/Pagination/Pagination.js';
import { keepTabInside } from '../../components/ProductModal/keepTabInside.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { BalanceImpactCards } from './BalanceImpactCards.js';
import {
  DEFAULT_MOVEMENT_FILTERS,
  filterMovements,
  getMovementUnitCost,
  getShareOfStockValue,
  hasActiveMovementFilters,
  type MovementFilters,
  MOVEMENTS_PAGE_SIZE,
  type MovementView,
  toMovementView,
} from './movementList.js';
import { IconClose, IconPlusCircle, IconRefresh } from './StockIcons.js';
import styles from './StockMovementsDialog.module.css';
import {
  formatDayAndTime,
  formatEntrySource,
  formatInventoryCount,
  formatMovementQuantity,
  formatSignedCost,
  MOVEMENT_CATEGORY_LABELS,
} from './stockLabels.js';
import type { StockRow } from './stockRows.js';

type StockMovementsDialogProps = {
  /** Produto do "Ver movimentações"; null lista todos (botão e F7). */
  row: StockRow | null;
  rowsById: ReadonlyMap<string, StockRow>;
  suppliers: readonly Supplier[];
  now: Date;
  onClose: () => void;
  /** "+ Novo Ajuste": a página fecha a lista e abre o painel no ajuste. */
  onNewAdjustment: () => void;
  /** Recebe o foco ao fechar quando quem abriu não está mais na tela. */
  fallbackFocusRef: RefObject<HTMLElement | null>;
};

// Ordem do filtro "Tipo", a mesma do v2 do Figma.
const CATEGORY_OPTIONS: readonly MovementCategory[] = [
  'purchase',
  'customerReturn',
  'supplierReturn',
  'adjustment',
  'breakage',
  'inventory',
  'sale',
];

// Cor do selo do tipo e da quantidade: perda em vermelho, venda em cinza,
// entrada em amarelo, como no v2.
function getTone(view: MovementView): 'in' | 'loss' | 'out' | 'neutral' {
  if (view.category === 'sale') return 'neutral';
  if (view.units > 0) return 'in';
  if (view.units === 0) return 'neutral';
  return view.category === 'supplierReturn' ? 'out' : 'loss';
}

// "NF-e #004812" com o fornecedor, ou o motivo, na coluna Doc / Ref.
function describeSource(
  movement: StockMovement,
  suppliers: readonly Supplier[],
): string | null {
  if (movement.reason) return `Motivo: ${movement.reason}`;
  const supplier = suppliers.find((item) => item.id === movement.supplierId);
  const invoice = movement.invoiceNumber
    ? `NF #${movement.invoiceNumber}`
    : null;
  if (supplier && invoice) return `${supplier.name} (${invoice})`;
  return supplier?.name ?? invoice;
}

function MovementQuantity({
  view,
  unit,
}: {
  view: MovementView;
  unit: string;
}) {
  const tone = getTone(view);
  const direction = view.units < 0 ? 'Saída' : 'Entrada';
  if (view.movement.type === 'inventory') {
    return (
      <span className={styles.quantityCell}>
        <span className={styles.quantity}>
          {formatInventoryCount(view.movement.quantity, unit)}
        </span>
        <span className={`${styles.quantityNote} ${styles[tone]}`}>
          {view.units === 0
            ? '(sem diferença)'
            : `(${direction.toLowerCase()} de ${Math.abs(view.units)} ${unit})`}
        </span>
      </span>
    );
  }
  return (
    <span
      className={`${styles.quantity} ${styles.quantityPill} ${styles[tone]}`}
    >
      <span className="visually-hidden">{direction}: </span>
      {formatMovementQuantity(view.units, unit)}
    </span>
  );
}

function TypeBadge({ view }: { view: MovementView }) {
  return (
    <span className={`${styles.typeBadge} ${styles[getTone(view)]}`}>
      {MOVEMENT_CATEGORY_LABELS[view.category]}
    </span>
  );
}

function MovementValue({ view }: { view: MovementView }) {
  if (view.value === null) {
    return <span className={styles.muted}>Sem custo</span>;
  }
  return (
    <span className={view.value < 0 ? styles.valueOut : styles.valueIn}>
      {formatSignedCost(view.value)}
    </span>
  );
}

function SkeletonRows() {
  return (
    <div className={styles.skeletonList} aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className={styles.skeletonRow}>
          <span className={styles.skeletonLine} />
          <span className={styles.skeletonLine} />
          <span className={styles.skeletonLine} />
        </div>
      ))}
    </div>
  );
}

// "Movimentações" e F7 (Histórico NF) abrem esta tela, a "Lista de
// Movimentações" com o "Impacto no Balanço" do v2 do Figma (task #180): o
// impacto do período em dinheiro ao custo, os filtros e as movimentações da
// mais nova para a mais antiga, com o tipo, a entrada ou saída, o valor e a
// NF ou o motivo. No celular as linhas viram cartões. O registro em si fica
// no painel Nova Entrada (#134), aberto pelo "+ Novo Ajuste".
export function StockMovementsDialog({
  row,
  rowsById,
  suppliers,
  now,
  onClose,
  onNewAdjustment,
  fallbackFocusRef,
}: StockMovementsDialogProps) {
  const { movements, loading, error, reload } = useStockMovements();
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listTopRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const searchId = useId();
  const typeId = useId();
  const [filters, setFilters] = useState<MovementFilters>(
    DEFAULT_MOVEMENT_FILTERS,
  );
  const [page, setPage] = useState(1);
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

  const scoped = useMemo(
    () =>
      (row
        ? movements.filter((movement) => movement.productId === row.product.id)
        : movements
      ).map((movement) => toMovementView(movement, rowsById)),
    [movements, row, rowsById],
  );
  // O impacto segue os mesmos filtros da lista, como no estado vazio do v2.
  const shown = filterMovements(scoped, filters, now);
  const impact = getBalanceImpact(
    shown.map((view) => view.movement),
    (movement) =>
      getMovementUnitCost(movement, rowsById.get(movement.productId) ?? null),
  );
  const lossShare = getShareOfStockValue(
    impact.losses.value,
    row ? [row] : [...rowsById.values()],
  );

  const totalPages = Math.max(1, Math.ceil(shown.length / MOVEMENTS_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageViews = shown.slice(
    (currentPage - 1) * MOVEMENTS_PAGE_SIZE,
    currentPage * MOVEMENTS_PAGE_SIZE,
  );
  const firstShown = (currentPage - 1) * MOVEMENTS_PAGE_SIZE + 1;
  const lastShown = Math.min(currentPage * MOVEMENTS_PAGE_SIZE, shown.length);
  const filtersActive = hasActiveMovementFilters(filters);

  // Todo filtro volta para a página 1.
  function updateFilters(changes: Partial<MovementFilters>) {
    setFilters((prev) => ({ ...prev, ...changes }));
    setPage(1);
  }

  // "Limpar filtros e ver recentes": tudo, de todo o período.
  function clearFilters() {
    updateFilters({ ...DEFAULT_MOVEMENT_FILTERS, period: 'all' });
  }

  function changePage(next: number) {
    setPage(next);
    listTopRef.current?.scrollIntoView({ block: 'nearest' });
  }

  function renderEmpty() {
    const nothingYet = scoped.length === 0;
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>
          {nothingYet
            ? 'Nenhuma movimentação registrada ainda.'
            : 'Nenhuma movimentação de estoque encontrada'}
        </p>
        <p className={styles.emptyText}>
          {nothingYet
            ? 'As entradas, devoluções, ajustes, quebras e balanços aparecem aqui.'
            : 'Não há entradas, saídas ou ajustes para os filtros escolhidos. Mude o período, o tipo ou a busca para ver os lançamentos.'}
        </p>
        <div className={styles.emptyActions}>
          {!nothingYet && (
            <Button
              variant="primary"
              icon={<IconRefresh />}
              onClick={clearFilters}
            >
              Limpar filtros e ver recentes
            </Button>
          )}
          <Button
            variant={nothingYet ? 'primary' : 'outline'}
            icon={<IconPlusCircle />}
            onClick={onNewAdjustment}
          >
            Novo Ajuste Manual
          </Button>
        </div>
      </div>
    );
  }

  function renderSource(view: MovementView) {
    const source = describeSource(view.movement, suppliers);
    return source ?? <span className={styles.muted}>—</span>;
  }

  function renderTable() {
    return (
      <table className={styles.table}>
        <caption className="visually-hidden">
          Movimentações, da mais nova para a mais antiga
        </caption>
        <thead>
          <tr>
            <th scope="col">Data &amp; hora</th>
            {!row && <th scope="col">Produto</th>}
            <th scope="col">Tipo</th>
            <th scope="col" className={styles.numeric}>
              Quantidade
            </th>
            <th scope="col" className={styles.numeric}>
              Valor ao custo
            </th>
            <th scope="col">Doc / Ref</th>
          </tr>
        </thead>
        <tbody>
          {pageViews.map((view) => {
            const { movement } = view;
            const unit = view.row?.stock.unit ?? 'un';
            return (
              <tr key={movement.id}>
                <td className={styles.when}>
                  {formatDayAndTime(movement.createdAt, now)}
                </td>
                {!row && (
                  <td>
                    <span className={styles.productName}>
                      {view.row?.product.name ?? 'Produto fora da lista'}
                    </span>
                    {view.row && (
                      <span className={styles.productCode}>
                        SKU: {formatSku(view.row.extras.sku)}
                      </span>
                    )}
                  </td>
                )}
                <td>
                  <TypeBadge view={view} />
                </td>
                <td className={styles.numeric}>
                  <MovementQuantity view={view} unit={unit} />
                </td>
                <td className={styles.numeric}>
                  <MovementValue view={view} />
                </td>
                <td className={styles.source}>
                  <span>{renderSource(view)}</span>
                  <span className={styles.stockChange}>
                    Estoque: {movement.previousStock} →{' '}
                    {movement.resultingStock} {unit}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  // Cartões do celular, como no frame "Movimentações de Estoque" do v2.
  function renderCards() {
    return (
      <ol className={styles.cards}>
        {pageViews.map((view) => {
          const { movement } = view;
          const unit = view.row?.stock.unit ?? 'un';
          return (
            <li key={movement.id} className={styles.card}>
              <div className={styles.cardTop}>
                <span className={styles.cardMeta}>
                  <TypeBadge view={view} />
                  <span>{formatDayAndTime(movement.createdAt, now)}</span>
                </span>
                <MovementQuantity view={view} unit={unit} />
              </div>
              {!row && (
                <p className={styles.productName}>
                  {view.row?.product.name ?? 'Produto fora da lista'}
                </p>
              )}
              <p className={styles.cardSource}>{renderSource(view)}</p>
              <div className={styles.cardFooter}>
                <span>
                  Estoque: {movement.previousStock} → {movement.resultingStock}{' '}
                  {unit}
                </span>
                <MovementValue view={view} />
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  function renderList() {
    if (loading) {
      return (
        <>
          <p role="status" className={styles.loadingText}>
            Carregando movimentações...
          </p>
          <SkeletonRows />
        </>
      );
    }
    if (shown.length === 0) return renderEmpty();
    return (
      <>
        {isPhone ? renderCards() : renderTable()}
        <div className={styles.listFooter}>
          <span role="status">
            Mostrando {firstShown} a {lastShown} de {shown.length}{' '}
            {shown.length === 1 ? 'movimentação' : 'movimentações'}
          </span>
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={changePage}
            controls="arrows"
            label="Páginas das movimentações"
          />
        </div>
      </>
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
                : 'Entradas, saídas, perdas e balanço do estoque'}
            </p>
          </div>
          <div className={styles.headerActions}>
            <Button
              variant="primary"
              icon={<IconPlusCircle />}
              className={styles.newAdjustment}
              onClick={onNewAdjustment}
            >
              Novo Ajuste
            </Button>
            <button
              type="button"
              className={styles.close}
              aria-label="Fechar"
              onClick={onClose}
            >
              <IconClose />
            </button>
          </div>
        </header>

        {row && (
          <p className={styles.lastEntry}>
            Última entrada:{' '}
            {row.stock.lastEntry
              ? `${formatDayAndTime(row.stock.lastEntry.date, now)} • ${formatEntrySource(row.stock.lastEntry)}`
              : 'nenhuma registrada'}
          </p>
        )}

        <div className={styles.body}>
          {error ? (
            <div role="alert" className={styles.errorBox}>
              <div>
                <p className={styles.errorTitle}>{error}</p>
                <p className={styles.errorText}>
                  Confira a conexão e tente de novo. O estoque não mudou.
                </p>
              </div>
              <Button variant="outline" icon={<IconRefresh />} onClick={reload}>
                Tentar novamente
              </Button>
            </div>
          ) : (
            <>
              <BalanceImpactCards
                impact={loading ? null : impact}
                lossShare={lossShare}
                period={filters.period}
                onPeriodChange={(period) => updateFilters({ period })}
                now={now}
              />

              <div className={styles.filters} ref={listTopRef}>
                <div className={styles.filterField}>
                  <label htmlFor={searchId} className={styles.filterLabel}>
                    Buscar
                  </label>
                  <input
                    id={searchId}
                    type="search"
                    className={styles.filterInput}
                    placeholder="Produto, SKU, EAN, NF ou motivo"
                    autoComplete="off"
                    value={filters.search}
                    onChange={(e) => updateFilters({ search: e.target.value })}
                  />
                </div>
                <div className={styles.filterField}>
                  <label htmlFor={typeId} className={styles.filterLabel}>
                    Tipo
                  </label>
                  <select
                    id={typeId}
                    className={styles.filterInput}
                    value={filters.category ?? ''}
                    onChange={(e) =>
                      updateFilters({
                        category: (e.target.value ||
                          null) as MovementCategory | null,
                      })
                    }
                  >
                    <option value="">Todos os tipos</option>
                    {CATEGORY_OPTIONS.map((category) => (
                      <option key={category} value={category}>
                        {MOVEMENT_CATEGORY_LABELS[category]}
                      </option>
                    ))}
                  </select>
                </div>
                {filtersActive && (
                  <button
                    type="button"
                    className={styles.clearFilters}
                    onClick={() => updateFilters(DEFAULT_MOVEMENT_FILTERS)}
                  >
                    Limpar filtros
                  </button>
                )}
              </div>

              <div className={styles.list}>{renderList()}</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
