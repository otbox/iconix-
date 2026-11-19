import { useEffect, useRef } from 'react';
import { useSaleDetail } from '../../../application/sale/useSalesHistory.js';
import { paymentMethodLabel } from '../../../domain/sale/salesFilters.js';
import { Button } from '../../components/Button/Button.js';
import styles from './SalesHistoryPage.module.css';
import { formatCents, formatSaleDateTime } from './salesFormat.js';
import { IconClose, IconRetry } from './SalesIcons.js';

type SaleDetailPanelProps = {
  saleId: string;
  /** No celular o detalhe cobre a tela, como um diálogo. */
  fullScreen: boolean;
  onClose: () => void;
};

// "Detalhe da Venda": fechamento (subtotal, desconto, total pago) e os itens
// com quantidade e preço, buscados ao abrir (GET /api/v1/sales/:id).
export function SaleDetailPanel({
  saleId,
  fullScreen,
  onClose,
}: SaleDetailPanelProps) {
  const { sale, loading, error, reload } = useSaleDetail(saleId);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // O foco vai para o título ao abrir outra venda; Esc fecha.
  useEffect(() => {
    titleRef.current?.focus();
  }, [saleId]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const content = (
    <>
      <header className={styles.detailHeader}>
        <h2 ref={titleRef} tabIndex={-1} className={styles.detailTitle}>
          Detalhe da Venda
        </h2>
        <button
          type="button"
          className={styles.iconButton}
          onClick={onClose}
          aria-label="Fechar detalhe"
        >
          <IconClose />
        </button>
      </header>

      {loading && (
        <p className={styles.detailStatus} role="status">
          Carregando itens…
        </p>
      )}

      {error && (
        <div className={styles.detailStatus} role="alert">
          <p>{error}</p>
          <Button variant="outline" icon={<IconRetry />} onClick={reload}>
            Tentar novamente
          </Button>
        </div>
      )}

      {sale && (
        <div className={styles.detailBody}>
          <p className={styles.detailMeta}>
            <time dateTime={sale.soldAt}>
              {formatSaleDateTime(sale.soldAt)}
            </time>
            <span className={styles.paymentTag}>
              Pagamento: {paymentMethodLabel(sale.paymentMethod)}
            </span>
          </p>

          <section
            className={styles.closing}
            aria-labelledby="sale-closing-title"
          >
            <h3 id="sale-closing-title" className={styles.sectionLabel}>
              Fechamento do cupom
            </h3>
            <dl className={styles.closingList}>
              <div>
                <dt>Subtotal</dt>
                <dd>{formatCents(sale.subtotal)}</dd>
              </div>
              <div className={styles.discountLine}>
                <dt>Desconto aplicado</dt>
                <dd>
                  {sale.discount > 0
                    ? `- ${formatCents(sale.discount)}`
                    : formatCents(0)}
                </dd>
              </div>
              <div className={styles.totalLine}>
                <dt>Total pago</dt>
                <dd>{formatCents(sale.total)}</dd>
              </div>
              {sale.receivedAmount !== null && (
                <>
                  <div>
                    <dt>Valor recebido</dt>
                    <dd>{formatCents(sale.receivedAmount)}</dd>
                  </div>
                  <div>
                    <dt>Troco</dt>
                    <dd>
                      {formatCents(
                        Math.max(sale.receivedAmount - sale.total, 0),
                      )}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </section>

          <section aria-labelledby="sale-items-title">
            <div className={styles.itemsHeader}>
              <h3 id="sale-items-title" className={styles.itemsTitle}>
                Itens da Venda ({sale.items.length})
              </h3>
              <span className={styles.cardCaption}>Preço unit.</span>
            </div>
            <ul className={styles.itemList}>
              {sale.items.map((item, index) => (
                <li key={`${item.productId}-${index}`} className={styles.item}>
                  <span className={styles.itemName}>{item.name}</span>
                  <span className={styles.itemPrice}>
                    {formatCents(item.unitPrice)}
                  </span>
                  <span className={styles.itemQty}>
                    Qtd: {item.quantity} un
                  </span>
                  <span className={styles.itemTotal}>
                    Total: {formatCents(item.total)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      <div className={styles.detailFooter}>
        <Button variant="outline" icon={<IconClose />} onClick={onClose}>
          Fechar
        </Button>
      </div>
    </>
  );

  if (fullScreen) {
    return (
      <div
        className={`${styles.detailPanel} ${styles.detailFullScreen}`}
        role="dialog"
        aria-modal="true"
        aria-label="Detalhe da venda"
        data-modal-layer=""
      >
        {content}
      </div>
    );
  }

  return (
    <aside className={styles.detailPanel} aria-label="Detalhe da venda">
      {content}
    </aside>
  );
}
