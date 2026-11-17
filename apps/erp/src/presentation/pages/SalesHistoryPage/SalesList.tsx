import type { SaleSummary } from '../../../domain/sale/sale.types.js';
import { paymentMethodLabel } from '../../../domain/sale/salesFilters.js';
import styles from './SalesHistoryPage.module.css';
import {
  formatCents,
  formatItemsCount,
  formatSaleDay,
  formatSaleTime,
} from './salesFormat.js';
import { IconChevronRight } from './SalesIcons.js';

type SalesListProps = {
  sales: SaleSummary[];
  /** Período de mais de um dia: o horário ganha o dia na frente. */
  showDay: boolean;
  selectedId: string | null;
  onOpen: (id: string) => void;
};

function SaleWhen({ sale, showDay }: { sale: SaleSummary; showDay: boolean }) {
  return (
    <>
      {showDay && (
        <span className={styles.saleDay}>{formatSaleDay(sale.soldAt)} </span>
      )}
      <time dateTime={sale.soldAt}>{formatSaleTime(sale.soldAt)}</time>
    </>
  );
}

/** "Vendas Realizadas" no computador: uma linha por venda. */
export function SalesTable({
  sales,
  showDay,
  selectedId,
  onOpen,
}: SalesListProps) {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">Horário</th>
          <th scope="col">Total</th>
          <th scope="col">Desconto</th>
          <th scope="col">Forma de pagamento</th>
          <th scope="col">Nº de itens</th>
          <th scope="col">
            <span className="visually-hidden">Ações</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {sales.map((sale) => {
          const selected = sale.id === selectedId;
          return (
            <tr
              key={sale.id}
              className={selected ? styles.selectedRow : undefined}
              aria-current={selected ? 'true' : undefined}
            >
              <td className={styles.timeCell}>
                <SaleWhen sale={sale} showDay={showDay} />
              </td>
              <td className={styles.money}>{formatCents(sale.total)}</td>
              <td className={styles.mutedMoney}>
                {formatCents(sale.discount)}
              </td>
              <td>
                <span className={styles.paymentTag}>
                  {paymentMethodLabel(sale.paymentMethod)}
                </span>
              </td>
              <td>{formatItemsCount(sale.itemsCount)}</td>
              <td className={styles.actionCell}>
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => onOpen(sale.id)}
                >
                  Ver itens
                  <span className="visually-hidden">
                    {' '}
                    da venda das {formatSaleTime(sale.soldAt)}
                  </span>
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** No celular, cada venda vira um cartão que abre o detalhe. */
export function SalesCardList({
  sales,
  showDay,
  selectedId,
  onOpen,
}: SalesListProps) {
  return (
    <ul className={styles.cardList} aria-label="Vendas realizadas">
      {sales.map((sale) => (
        <li key={sale.id}>
          <button
            type="button"
            className={`${styles.saleCard}${sale.id === selectedId ? ` ${styles.selectedCard}` : ''}`}
            onClick={() => onOpen(sale.id)}
          >
            <span className={styles.cardMain}>
              <span className={styles.cardTime}>
                <SaleWhen sale={sale} showDay={showDay} />
              </span>
              <span className={styles.cardMeta}>
                <span className={styles.paymentTag}>
                  {paymentMethodLabel(sale.paymentMethod)}
                </span>
                <span>{formatItemsCount(sale.itemsCount)}</span>
              </span>
            </span>
            <span className={styles.cardAmounts}>
              <span className={styles.cardTotal}>
                {formatCents(sale.total)}
              </span>
              <span
                className={
                  sale.discount > 0
                    ? styles.cardDiscount
                    : styles.cardNoDiscount
                }
              >
                {sale.discount > 0
                  ? `Desconto: -${formatCents(sale.discount)}`
                  : 'Sem desconto'}
              </span>
            </span>
            <span className={styles.cardChevron}>
              <IconChevronRight />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Linhas cinzas no lugar da lista enquanto ela carrega. */
export function SalesSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={styles.skeletonRow}>
          <span className={styles.skeletonBlock} />
          <span className={styles.skeletonBlock} />
          <span className={styles.skeletonBlock} />
        </div>
      ))}
    </div>
  );
}
