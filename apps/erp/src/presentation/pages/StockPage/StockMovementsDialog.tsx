import {
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useStockMovements } from '../../../application/stock/useStockMovements.js';
import type {
  BalanceLine,
  StockBalanceImpact,
  StockMovement,
  StockMovementRecordType,
} from '../../../domain/stock/stock.types.js';
import {
  getLastDaysPeriod,
  getMovementFlow,
  getMovementValue,
} from '../../../domain/stock/stockBalance.js';
import { keepTabInside } from '../../components/ProductModal/keepTabInside.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { IconClose } from './StockIcons.js';
import styles from './StockMovementsDialog.module.css';
import {
  formatCurrency,
  formatDateKey,
  formatDayAndTime,
  formatEntrySource,
  formatRecordedQuantity,
  MOVEMENT_TYPE_LABELS,
  pluralize,
} from './stockLabels.js';
import type { StockRow } from './stockRows.js';

/** Período padrão da lista, como no protótipo: "Últimos 30 dias". */
const DEFAULT_DAYS = 30;
const PAGE_SIZES = [10, 25, 50] as const;
const TYPE_OPTIONS = Object.keys(
  MOVEMENT_TYPE_LABELS,
) as StockMovementRecordType[];

type StockMovementsDialogProps = {
  /** Produto do "Ver movimentações"; null lista todos (botão e F7). */
  row: StockRow | null;
  rowsById: ReadonlyMap<string, StockRow>;
  now: Date;
  onClose: () => void;
  /** Recebe o foco ao fechar quando quem abriu não está mais na tela. */
  fallbackFocusRef: RefObject<HTMLElement | null>;
};

function describeSource(movement: StockMovement): string | null {
  // O motivo do saldo inicial repete o tipo: não diz nada a mais.
  if (movement.type === 'initial') return null;
  // O da venda guarda o número dela: "Venda <id>".
  if (movement.reason) {
    return movement.type === 'sale'
      ? movement.reason
      : `Motivo: ${movement.reason}`;
  }
  // O fornecedor é o nome digitado na entrada (#258).
  const supplierName = movement.supplierName || null;
  const invoice = movement.invoiceNumber
    ? `NF #${movement.invoiceNumber}`
    : null;
  if (supplierName && invoice) return `${supplierName} (${invoice})`;
  return supplierName ?? invoice;
}

// "24/10/2026 15:10": o dia da movimentação e a hora em que foi gravada (a
// hora só quando a gravação foi no mesmo dia, para não confundir).
function formatWhen(movement: StockMovement): string {
  const day = formatDateKey(movement.date);
  const created = new Date(movement.createdAt);
  if (Number.isNaN(created.getTime())) return day;
  const createdDay = formatDateKey(
    [
      created.getFullYear(),
      String(created.getMonth() + 1).padStart(2, '0'),
      String(created.getDate()).padStart(2, '0'),
    ].join('-'),
  );
  if (createdDay !== day) return day;
  const time = created.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${day} ${time}`;
}

const FLOW_LABELS = { in: 'Entrada', out: 'Saída', none: 'Sem diferença' };

function getPeriodError(from: string, to: string): string | null {
  if (!from || !to) return 'Informe o início e o fim do período.';
  if (from > to) return 'O início do período não pode ser depois do fim.';
  return null;
}

function ImpactCard({
  title,
  line,
  note,
  tone,
}: {
  title: string;
  line: BalanceLine;
  note: string;
  tone: 'in' | 'out' | 'neutral';
}) {
  return (
    <div className={`${styles.impactCard} ${styles[tone]}`}>
      <span className={styles.impactTitle}>{title}</span>
      <strong className={styles.impactValue}>
        {formatCurrency(line.value)}
      </strong>
      <span className={styles.impactNote}>{note}</span>
    </div>
  );
}

// "Impacto no Balanço de Estoque" do protótipo da #176: o que entrou e o que
// se perdeu no período, ao custo. Vendas e devoluções ao fornecedor vêm à
// parte (não são perda).
function BalanceImpactCards({ impact }: { impact: StockBalanceImpact }) {
  return (
    <section className={styles.impact} aria-label="Impacto no balanço">
      <div className={styles.impactGrid}>
        <ImpactCard
          title="Entradas ao custo"
          line={impact.entries}
          tone="in"
          note={`${pluralize(impact.entries.count, 'entrada', 'entradas')} • ${impact.entries.units} un`}
        />
        <ImpactCard
          title="Perdas / quebras ao custo"
          line={impact.losses}
          tone="out"
          note={`${pluralize(impact.losses.count, 'ocorrência', 'ocorrências')} • ${impact.losses.units} un`}
        />
        <ImpactCard
          title="Vendas PDV ao custo"
          line={impact.sales}
          tone="neutral"
          note={`${pluralize(impact.sales.count, 'baixa', 'baixas')} • ${impact.sales.units} un`}
        />
        <ImpactCard
          title="Devolvido ao fornecedor"
          line={impact.supplierReturns}
          tone="neutral"
          note={`${pluralize(impact.supplierReturns.count, 'devolução', 'devoluções')} • ${impact.supplierReturns.units} un`}
        />
      </div>
      {impact.byType.length > 0 && (
        <ul className={styles.byType} aria-label="Impacto por tipo">
          {impact.byType.map((line) => (
            <li key={`${line.type}-${line.direction}`}>
              {MOVEMENT_TYPE_LABELS[line.type]}
              {line.type === 'adjustment' || line.type === 'inventory'
                ? ` (${line.direction === 'in' ? 'entrada' : 'saída'})`
                : ''}
              : {formatCurrency(line.value)}
            </li>
          ))}
        </ul>
      )}
      {impact.withoutCost > 0 && (
        <p className={styles.impactWarning}>
          {pluralize(
            impact.withoutCost,
            'movimentação sem custo ficou',
            'movimentações sem custo ficaram',
          )}{' '}
          fora dos valores.
        </p>
      )}
    </section>
  );
}

// "Lista de Movimentações" e "Impacto no Balanço" (#180, telas da UX na #176):
// todas as movimentações do período, com a entrada ou saída, o valor ao custo
// e a NF ou o motivo, filtradas por período e tipo, e o resumo do período ao
// custo. "Movimentações", F7 e o "Ver movimentações" da linha abrem aqui; o
// registro em si fica no painel Nova Entrada (#134).
export function StockMovementsDialog({
  row,
  rowsById,
  now,
  onClose,
  fallbackFocusRef,
}: StockMovementsDialogProps) {
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const [defaultPeriod] = useState(() => getLastDaysPeriod(DEFAULT_DAYS, now));
  const [from, setFrom] = useState(defaultPeriod.from);
  const [to, setTo] = useState(defaultPeriod.to);
  const [type, setType] = useState<StockMovementRecordType | ''>('');
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const [page, setPage] = useState(1);

  // Período invertido ou incompleto não vai ao backend: fica o aviso, e a
  // lista segue no último período que valia.
  const periodError = getPeriodError(from, to);
  const [appliedPeriod, setAppliedPeriod] = useState(defaultPeriod);

  function changePeriod(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    if (!getPeriodError(nextFrom, nextTo)) {
      setAppliedPeriod({ from: nextFrom, to: nextTo });
      setPage(1);
    }
  }

  function changeType(next: StockMovementRecordType | '') {
    setType(next);
    setPage(1);
  }

  const { movements, impact, loading, error, reload } = useStockMovements({
    productId: row?.product.id,
    type: type || undefined,
    from: appliedPeriod.from,
    to: appliedPeriod.to,
    withImpact: !row,
  });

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

  const pageCount = Math.max(1, Math.ceil(movements.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const shown = useMemo(
    () => movements.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [movements, currentPage, pageSize],
  );
  const filtered =
    Boolean(type) || from !== defaultPeriod.from || to !== defaultPeriod.to;

  function clearFilters() {
    changePeriod(defaultPeriod.from, defaultPeriod.to);
    changeType('');
  }

  function describe(movement: StockMovement) {
    const movementRow = rowsById.get(movement.productId);
    const unit = movementRow?.stock.unit ?? 'un';
    const value = getMovementValue(movement);
    return {
      movementRow,
      flow: getMovementFlow(movement),
      quantity: formatRecordedQuantity(movement, unit),
      value: value === null ? '—' : formatCurrency(value),
      source: describeSource(movement),
      when: formatWhen(movement),
    };
  }

  function renderSkeleton() {
    return (
      <div className={styles.skeleton} aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className={styles.skeletonRow}>
            <span className={styles.skeletonBlock} />
            <span className={styles.skeletonBlock} />
            <span className={styles.skeletonBlock} />
          </div>
        ))}
      </div>
    );
  }

  function renderTable() {
    return (
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Data &amp; hora</th>
            {!row && <th scope="col">Produto</th>}
            <th scope="col">Tipo</th>
            <th scope="col">Quantidade</th>
            <th scope="col">Valor ao custo</th>
            <th scope="col">Doc / fornecedor / motivo</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((movement) => {
            const info = describe(movement);
            return (
              <tr key={movement.id}>
                <td>{info.when}</td>
                {!row && (
                  <td>
                    {info.movementRow?.product.name ?? 'Produto fora da lista'}
                  </td>
                )}
                <td>
                  {MOVEMENT_TYPE_LABELS[movement.type]}
                  <span className={styles.flowCaption}>
                    {FLOW_LABELS[info.flow]}
                  </span>
                </td>
                <td className={`${styles.quantity} ${styles[info.flow]}`}>
                  {info.quantity}
                </td>
                <td>{info.value}</td>
                <td>{info.source ?? '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  function renderCards() {
    return (
      <ol className={styles.list}>
        {shown.map((movement) => {
          const info = describe(movement);
          return (
            <li key={movement.id} className={styles.item}>
              <div className={styles.itemTop}>
                <span className={styles.type}>
                  {MOVEMENT_TYPE_LABELS[movement.type]}
                </span>
                <span className={`${styles.quantity} ${styles[info.flow]}`}>
                  {info.quantity}
                </span>
              </div>
              {!row && (
                <div className={styles.product}>
                  {info.movementRow?.product.name ?? 'Produto fora da lista'}
                </div>
              )}
              <div className={styles.details}>
                <span>{info.when}</span>
                <span>{FLOW_LABELS[info.flow]}</span>
                <span>Ao custo: {info.value}</span>
                {info.source && <span>{info.source}</span>}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  function renderBody() {
    if (loading) {
      return (
        <div role="status" aria-busy="true">
          <p className={styles.srOnly}>Carregando movimentações...</p>
          {renderSkeleton()}
        </div>
      );
    }
    if (error) {
      return (
        <div role="alert" className={`${styles.state} ${styles.error}`}>
          <p>{error}</p>
          <button type="button" className={styles.retry} onClick={reload}>
            Tentar novamente
          </button>
        </div>
      );
    }
    if (movements.length === 0) {
      return (
        <div className={styles.state}>
          <p className={styles.emptyTitle}>Nenhuma movimentação no período</p>
          <p>Não há entradas, saídas ou ajustes para os filtros escolhidos.</p>
          {filtered && (
            <button
              type="button"
              className={styles.retry}
              onClick={clearFilters}
            >
              Limpar filtros
            </button>
          )}
        </div>
      );
    }
    const first = (currentPage - 1) * pageSize + 1;
    const last = Math.min(currentPage * pageSize, movements.length);
    return (
      <>
        {isPhone ? renderCards() : renderTable()}
        <nav className={styles.pagination} aria-label="Paginação">
          <span>
            Mostrando {first} a {last} de{' '}
            {pluralize(movements.length, 'movimentação', 'movimentações')}
          </span>
          <label className={styles.pageSize}>
            Linhas por página
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <div className={styles.pageButtons}>
            <button
              type="button"
              className={styles.pageButton}
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Anterior
            </button>
            <span>
              Página {currentPage} de {pageCount}
            </span>
            <button
              type="button"
              className={styles.pageButton}
              disabled={currentPage >= pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              Próxima
            </button>
          </div>
        </nav>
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
                : 'Entradas, saídas, perdas e o impacto no balanço'}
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

        <div className={styles.body}>
          <div className={styles.filters}>
            <label className={styles.filter}>
              De
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => changePeriod(e.target.value, to)}
              />
            </label>
            <label className={styles.filter}>
              Até
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => changePeriod(from, e.target.value)}
              />
            </label>
            <label className={styles.filter}>
              Tipo
              <select
                value={type}
                onChange={(e) =>
                  changeType(e.target.value as StockMovementRecordType | '')
                }
              >
                <option value="">Todos os tipos</option>
                {TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {MOVEMENT_TYPE_LABELS[option]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {periodError && (
            <p role="alert" className={styles.periodError}>
              {periodError}
            </p>
          )}

          {!row && impact && !loading && !error && (
            <BalanceImpactCards impact={impact} />
          )}

          {renderBody()}
        </div>
      </div>
    </div>
  );
}
