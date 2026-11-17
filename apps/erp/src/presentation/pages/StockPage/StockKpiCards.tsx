import type { StockSummary } from '../../../domain/stock/stock.types.js';
import { Badge } from '../../components/Badge/Badge.js';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconInbox,
  IconVerified,
} from './StockIcons.js';
import styles from './StockKpiCards.module.css';
import {
  formatDaysAgo,
  formatPercent,
  formatReceivedInvoices,
  pluralize,
} from './stockLabels.js';

type StockKpiCardsProps = {
  /** Nomes dos produtos abaixo do mínimo, na ordem da tabela. */
  criticalNames: readonly string[];
  /** Null enquanto o estoque carrega. */
  summary: StockSummary | null;
  now: Date;
  onFilterCritical: () => void;
};

const RING_RADIUS = 15;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

// Anel de progresso do card de acurácia: o amarelo cobre a fração conferida.
// É decorativo: o número está escrito ao lado.
function ProgressRing({ percent }: { percent: number }) {
  const filled = (Math.min(100, Math.max(0, percent)) / 100) * RING_LENGTH;
  return (
    <svg
      className={styles.ring}
      width="36"
      height="36"
      viewBox="0 0 36 36"
      aria-hidden="true"
    >
      <circle className={styles.ringTrack} cx="18" cy="18" r={RING_RADIUS} />
      <circle
        className={styles.ringValue}
        cx="18"
        cy="18"
        r={RING_RADIUS}
        strokeDasharray={`${filled} ${RING_LENGTH}`}
        transform="rotate(-90 18 18)"
      />
    </svg>
  );
}

function describeCritical(count: number): string {
  if (count === 0) return 'Nenhum Produto Crítico';
  return count === 1 ? '1 Produto Crítico' : `${count} Produtos Críticos`;
}

// Os cards do topo do Figma: Reposição urgente, Entradas do dia e, quando há
// acurácia medida, Acurácia de inventário. Cada um é uma seção com título,
// para o leitor de tela navegar por eles.
export function StockKpiCards({
  criticalNames,
  summary,
  now,
  onFilterCritical,
}: StockKpiCardsProps) {
  const invoices = summary?.todayEntries.invoiceNumbers ?? [];
  return (
    <div className={styles.cards}>
      <section
        className={`${styles.card} ${styles.critical}`}
        aria-labelledby="stock-kpi-critical"
      >
        <div className={styles.top}>
          <span className={styles.icon} aria-hidden="true">
            <IconAlertTriangle />
          </span>
          <div className={styles.heading}>
            <div className={styles.labelRow}>
              <h2 id="stock-kpi-critical" className={styles.label}>
                Reposição urgente
              </h2>
              <Badge variant="restock" className={styles.badge}>
                Abaixo do Mín
              </Badge>
            </div>
            <p
              className={
                criticalNames.length > 0
                  ? styles.value
                  : `${styles.value} ${styles.valueCalm}`
              }
            >
              {summary ? describeCritical(criticalNames.length) : '—'}
            </p>
          </div>
        </div>
        <div className={styles.bottom}>
          <span className={styles.detail} title={criticalNames.join(', ')}>
            {criticalNames.length > 0
              ? criticalNames.join(', ')
              : 'Todos os produtos acima do mínimo'}
          </span>
          <button
            type="button"
            className={styles.link}
            onClick={onFilterCritical}
          >
            Filtrar{' '}
            <span className="visually-hidden">os produtos críticos</span>
            <IconArrowRight />
          </button>
        </div>
      </section>

      <section
        className={`${styles.card} ${styles.entries}`}
        aria-labelledby="stock-kpi-entries"
      >
        <div className={styles.top}>
          <span className={styles.icon} aria-hidden="true">
            <IconInbox />
          </span>
          <div className={styles.heading}>
            <div className={styles.labelRow}>
              <h2 id="stock-kpi-entries" className={styles.label}>
                Entradas do dia
              </h2>
              <Badge variant="muted" className={styles.badge}>
                Hoje
              </Badge>
            </div>
            <p className={styles.value}>
              {summary
                ? `+${pluralize(summary.todayEntries.units, 'unidade', 'unidades')}`
                : '—'}
            </p>
          </div>
        </div>
        <div className={styles.bottom}>
          <span className={styles.detail}>
            {summary
              ? formatReceivedInvoices(invoices, summary.todayEntries.units)
              : '—'}
          </span>
          {invoices.length > 0 && (
            <span className={styles.count}>
              {pluralize(invoices.length, 'NF', 'NFs')}
            </span>
          )}
        </div>
      </section>

      {/* Sem acurácia medida (nenhum inventário contado), o card não aparece:
          não há número a mostrar. */}
      {summary?.inventoryAccuracy != null && (
        <section
          className={`${styles.card} ${styles.accuracy}`}
          aria-labelledby="stock-kpi-accuracy"
        >
          <div className={styles.top}>
            <span className={styles.icon} aria-hidden="true">
              <IconVerified />
            </span>
            <div className={styles.heading}>
              <h2 id="stock-kpi-accuracy" className={styles.label}>
                Acurácia de inventário
              </h2>
              <p className={styles.value}>
                {`${formatPercent(summary.inventoryAccuracy)} Conferido`}
              </p>
            </div>
            <ProgressRing percent={summary.inventoryAccuracy} />
          </div>
          <div className={styles.bottom}>
            <span className={styles.detail}>
              {summary.lastInventoryAt
                ? `Último balanço físico ${formatDaysAgo(summary.lastInventoryAt, now)}`
                : 'Nenhum balanço físico registrado'}
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
