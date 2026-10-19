import { useId } from 'react';
import type { BalanceImpact } from '../../../domain/stock/stockBalance.js';
import {
  BALANCE_CARDS,
  type BalanceCard,
  describePeriodRange,
  MOVEMENT_PERIODS,
  type MovementPeriod,
} from './movementList.js';
import styles from './StockMovementsDialog.module.css';
import {
  formatCost,
  formatPercent,
  formatSignedCost,
  pluralize,
} from './stockLabels.js';

type BalanceImpactCardsProps = {
  /** Null enquanto as movimentações carregam: os cards viram esqueleto. */
  impact: BalanceImpact | null;
  /** Parte do estoque perdida, em %; null sem estoque com custo. */
  lossShare: number | null;
  period: MovementPeriod;
  onPeriodChange: (period: MovementPeriod) => void;
  now: Date;
};

const CARD_TITLES: Record<BalanceCard, string> = {
  entries: 'Entradas ao custo',
  losses: 'Perdas / quebras ao custo',
  sales: 'Vendas (PDV) ao custo',
};

function describeCard(card: BalanceCard, impact: BalanceImpact): string {
  switch (card) {
    case 'entries':
      if (impact.entries.count === 0) return 'Nenhuma entrada no período';
      return impact.entries.invoicedPurchases === impact.entries.count
        ? pluralize(
            impact.entries.invoicedPurchases,
            'compra registrada com NF-e',
            'compras registradas com NF-e',
          )
        : `${pluralize(impact.entries.count, 'entrada', 'entradas')}, ${pluralize(
            impact.entries.invoicedPurchases,
            'compra com NF-e',
            'compras com NF-e',
          )}`;
    case 'losses':
      return impact.losses.count === 0
        ? 'Nenhuma perda no período'
        : pluralize(
            impact.losses.count,
            'ocorrência registrada',
            'ocorrências registradas',
          );
    case 'sales':
      return impact.sales.count === 0
        ? 'Nenhuma venda do PDV registrada no estoque'
        : pluralize(impact.sales.count, 'saída no balcão', 'saídas no balcão');
  }
}

// "Impacto no Balanço de Estoque" do v2 do Figma: o período e um card por
// grupo (BALANCE_CARDS), em dinheiro ao custo. O saldo líquido do período
// fica no cabeçalho, como o "Impacto no balanço" do estado vazio do v2.
export function BalanceImpactCards({
  impact,
  lossShare,
  period,
  onPeriodChange,
  now,
}: BalanceImpactCardsProps) {
  const titleId = useId();
  const periodId = useId();
  const range = describePeriodRange(period, now);

  return (
    <section className={styles.impact} aria-labelledby={titleId}>
      <div className={styles.impactHeader}>
        <div className={styles.impactHeading}>
          <h3 id={titleId} className={styles.impactTitle}>
            Impacto no Balanço de Estoque
          </h3>
          <p className={styles.impactSubtitle}>
            Entradas, perdas e vendas do período, em dinheiro ao custo.
          </p>
        </div>
        <div className={styles.period}>
          <label htmlFor={periodId} className={styles.periodLabel}>
            Período
          </label>
          <select
            id={periodId}
            className={styles.periodSelect}
            value={period}
            onChange={(e) => onPeriodChange(e.target.value as MovementPeriod)}
          >
            {MOVEMENT_PERIODS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {range && <span className={styles.periodRange}>{range}</span>}
        </div>
      </div>

      <p className={styles.net} aria-live="polite">
        {impact ? (
          <>
            Saldo no balanço:{' '}
            <strong
              className={
                impact.net < 0 ? styles.netNegative : styles.netPositive
              }
            >
              {formatSignedCost(impact.net)}
            </strong>
          </>
        ) : (
          <span className={styles.skeletonLine} aria-hidden="true" />
        )}
      </p>

      <div className={styles.impactCards}>
        {BALANCE_CARDS.map((card) => (
          <div
            key={card}
            className={`${styles.impactCard} ${card === 'losses' ? styles.impactLoss : ''}`}
          >
            <p className={styles.impactLabel}>{CARD_TITLES[card]}</p>
            {impact ? (
              <>
                <p className={styles.impactValue}>
                  {formatCost(impact[card].value)}
                </p>
                <div className={styles.impactFooter}>
                  <span>{describeCard(card, impact)}</span>
                  {card === 'losses' &&
                    impact.losses.value > 0 &&
                    lossShare !== null && (
                      <span className={styles.lossShare}>
                        {formatPercent(lossShare)} do estoque
                      </span>
                    )}
                </div>
              </>
            ) : (
              <>
                <span
                  className={`${styles.skeletonLine} ${styles.skeletonValue}`}
                  aria-hidden="true"
                />
                <span className={styles.skeletonLine} aria-hidden="true" />
              </>
            )}
          </div>
        ))}
      </div>

      {impact && impact.withoutCost > 0 && (
        <p className={styles.impactNote}>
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
