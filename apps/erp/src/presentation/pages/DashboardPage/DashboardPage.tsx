import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useSalesDashboard } from '../../../application/sale/useSalesDashboard.js';
import {
  formatDateKey,
  type PeriodPreset,
  presetPeriod,
  salesFiltersToSearch,
} from '../../../domain/sale/salesFilters.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { Button } from '../../components/Button/Button.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { SaleDetailPanel } from '../SalesHistoryPage/SaleDetailPanel.js';
import history from '../SalesHistoryPage/SalesHistoryPage.module.css';
import {
  formatCents,
  formatSaleTime,
  formatSalesCount,
} from '../SalesHistoryPage/salesFormat.js';
import {
  IconInfo,
  IconReceipt,
  IconRetry,
} from '../SalesHistoryPage/SalesIcons.js';
import { SalesCardList, SalesSkeleton } from '../SalesHistoryPage/SalesList.js';
import { TopProductsCard } from '../SalesHistoryPage/TopProductsCard.js';
import styles from './DashboardPage.module.css';

type Preset = Exclude<PeriodPreset, 'custom'>;

const PRESETS: { id: Preset; label: string }[] = [
  { id: 'today', label: 'Hoje' },
  { id: 'last7', label: '7 dias' },
  { id: 'month', label: 'Mês' },
];

// Início (US-11): o painel de vendas que o Sergio abre no celular. Total
// vendido, número de vendas e ticket médio do período, as últimas vendas
// (com os itens ao tocar) e os mais vendidos, lidos do backend. Reaproveita
// as peças do Histórico de Vendas, que mostra o período inteiro.
export function DashboardPage() {
  // "Hoje" é fixado ao abrir a tela, como no Histórico de Vendas.
  const [now] = useState(() => new Date());
  const [preset, setPreset] = useState<Preset>('today');
  const period = presetPeriod(preset, now);
  const [openSaleId, setOpenSaleId] = useState<string | null>(null);
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const { data, loading, error, reload } = useSalesDashboard(period);
  const closeSale = useCallback(() => setOpenSaleId(null), []);

  const summary = data?.summary;
  const recent = data?.recent;
  const isToday = preset === 'today';
  const periodLabel = isToday
    ? `Hoje, ${formatDateKey(period.from)}`
    : `${formatDateKey(period.from)} a ${formatDateKey(period.to)}`;
  const historySearch = salesFiltersToSearch(
    { ...period, productId: null, page: 1 },
    now,
  ).toString();
  const historyLink = historySearch
    ? `${ROUTE_PATHS.salesHistory}?${historySearch}`
    : ROUTE_PATHS.salesHistory;

  function changePreset(next: Preset) {
    setOpenSaleId(null);
    setPreset(next);
  }

  return (
    <div className={history.page}>
      <div className={history.main}>
        <header className={history.header}>
          <div>
            <p className={history.eyebrow}>Painel de vendas</p>
            <h1 className={history.title}>Início</h1>
            <p className={history.subtitle}>{periodLabel}</p>
          </div>
        </header>

        <div className={styles.toolbar}>
          <div
            className={history.periodChips}
            role="group"
            aria-label="Período"
          >
            {PRESETS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={history.chip}
                aria-pressed={preset === id}
                onClick={() => changePreset(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className={styles.refresh}>
            {data && (
              <p className={styles.updatedAt} role="status">
                Atualizado às {formatSaleTime(data.updatedAt.toISOString())}
              </p>
            )}
            <Button
              variant="outline"
              icon={<IconRetry />}
              onClick={reload}
              disabled={loading}
              className={styles.refreshButton}
            >
              Atualizar
            </Button>
          </div>
        </div>

        <p className={history.notice}>
          <IconInfo />
          Uma venda feita com o caixa sem internet só aparece aqui depois que o
          PDV a reenviar.
        </p>

        {error && (
          <div
            className={`${history.errorState} ${styles.errorState}`}
            role="alert"
          >
            <div>
              <p className={history.errorTitle}>
                Falha ao carregar o painel de vendas
              </p>
              <p>{error} Confira a conexão com o servidor e tente de novo.</p>
            </div>
            <Button
              variant="primary"
              icon={<IconRetry />}
              onClick={reload}
              className={styles.refreshButton}
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {!error && (
          <section
            className={styles.kpis}
            aria-label="Resumo do período"
            aria-busy={loading}
          >
            <KpiCard
              label={isToday ? 'Total vendido hoje' : 'Total vendido'}
              value={summary && formatCents(summary.netTotal)}
              hint={
                summary &&
                (summary.discountTotal > 0
                  ? `Descontos: ${formatCents(summary.discountTotal)}`
                  : 'Sem descontos')
              }
              highlight
            />
            <KpiCard
              label="Nº de vendas"
              value={summary && String(summary.salesCount)}
              hint={
                summary &&
                (summary.lastSoldAt
                  ? `Última às ${formatSaleTime(summary.lastSoldAt)}`
                  : 'Nenhuma ainda')
              }
            />
            <KpiCard
              label="Ticket médio"
              value={summary && formatCents(summary.averageTicket)}
              hint={summary && 'Por venda'}
            />
          </section>
        )}

        {!error && (
          <section
            className={history.card}
            aria-labelledby="recent-sales-title"
            aria-busy={loading}
          >
            <header className={history.cardHeader}>
              <h2 id="recent-sales-title" className={history.cardTitle}>
                <IconReceipt />
                Últimas vendas
              </h2>
              {summary && summary.salesCount > 0 && (
                <span className={history.cardCaption}>
                  {formatSalesCount(summary.salesCount)} no período
                </span>
              )}
            </header>

            {loading && (
              <>
                <p className="visually-hidden" role="status">
                  Carregando vendas…
                </p>
                <SalesSkeleton rows={3} />
              </>
            )}

            {recent && recent.items.length === 0 && (
              <p className={history.cardEmpty}>
                {isToday
                  ? 'Nenhuma venda hoje ainda. As vendas do caixa aparecem aqui assim que chegam.'
                  : 'Nenhuma venda no período.'}
              </p>
            )}

            {recent && recent.items.length > 0 && (
              <>
                <SalesCardList
                  sales={recent.items}
                  showDay={period.from !== period.to}
                  selectedId={openSaleId}
                  onOpen={setOpenSaleId}
                />
                <Link to={historyLink} className={styles.historyLink}>
                  Ver todas no Histórico de Vendas
                </Link>
              </>
            )}
          </section>
        )}

        {!error && (
          <TopProductsCard
            products={summary?.topProducts ?? null}
            loading={loading}
          />
        )}
      </div>

      {openSaleId && (
        <SaleDetailPanel
          saleId={openSaleId}
          fullScreen={isPhone}
          onClose={closeSale}
        />
      )}
    </div>
  );
}

type KpiCardProps = {
  label: string;
  /** Undefined enquanto carrega: o cartão mostra a barra cinza. */
  value: string | undefined;
  hint: string | undefined;
  highlight?: boolean;
};

function KpiCard({ label, value, hint, highlight = false }: KpiCardProps) {
  return (
    <div
      className={`${styles.kpi}${highlight ? ` ${styles.kpiHighlight}` : ''}`}
    >
      <p className={styles.kpiLabel}>{label}</p>
      {value === undefined ? (
        <span className={styles.kpiSkeleton} aria-hidden="true" />
      ) : (
        <p className={styles.kpiValue}>{value}</p>
      )}
      {hint && <p className={styles.kpiHint}>{hint}</p>}
    </div>
  );
}
