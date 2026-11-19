import { type Ref } from 'react';
import { createPortal } from 'react-dom';
import { formatPriceInCents } from '../../../domain/money/money.js';
import { describeStockWarning } from '../../../domain/sale/sync.js';
import {
  describeBagCount,
  describeLineCount,
  summarizeCart,
} from '../../../domain/sale/cart.js';
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from '../../../domain/sale/payment.js';
import {
  formatDiscount,
  formatSaleDateTime,
} from '../../../domain/sale/receipt.js';
import type { RegisteredSale } from '../../../domain/sale/sale.types.js';
import type { TerminalSession } from '../../../domain/terminal/terminalSession.types.js';
import { Button } from '../../components/Button/Button.js';
import {
  IconArrowRight,
  IconBanknote,
  IconCashRegister,
  IconCheckCircle,
  IconCreditCard,
  IconPrinter,
  IconQrCode,
  IconReceipt,
  IconShare,
} from '../../components/icons.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import { PrintableReceipt } from './PrintableReceipt.js';
import { RegisteredLines } from './SaleLines.js';
import styles from './SaleSuccess.module.css';

const METHOD_ICONS: Record<PaymentMethod, typeof IconBanknote> = {
  cash: IconBanknote,
  pix: IconQrCode,
  card: IconCreditCard,
};

type SaleSuccessProps = {
  sale: RegisteredSale;
  session: TerminalSession;
  headingRef: Ref<HTMLHeadingElement>;
  receiptRef: Ref<HTMLElement>;
  onPrint: () => void;
  onShare: () => void;
  onShowReceipt: () => void;
  onNewSale: () => void;
};

/**
 * "Venda #OFF-1042 Registrada com Sucesso!", igual ao frame do Figma, sem os
 * termos técnicos (US-16): um botão de imprimir só (F8, embaixo) e o status
 * "Pendente de Envio"/"Enviada" no comprovante.
 */
export function SaleSuccess({
  sale,
  session,
  headingRef,
  receiptRef,
  onPrint,
  onShare,
  onShowReceipt,
  onNewSale,
}: SaleSuccessProps) {
  const summary = summarizeCart(sale.lines);
  const syncLabel = sale.synced ? 'Enviada' : 'Pendente de Envio';
  const MethodIcon = METHOD_ICONS[sale.paymentMethod];

  return (
    <>
      <section className={styles.card} aria-labelledby="sale-success-title">
        <div className={styles.header}>
          <span className={styles.featureIcon}>
            <IconCheckCircle size={28} />
          </span>
          <div className={styles.headline}>
            <p className={styles.meta}>
              <span className={styles.metaChip}>Cupom local emitido</span>
            </p>
            <h1
              id="sale-success-title"
              ref={headingRef}
              className={styles.title}
              tabIndex={-1}
            >
              Venda <span className={styles.saleNumber}>#{sale.number}</span>{' '}
              Registrada com Sucesso!
            </h1>
          </div>
          <div className={styles.headerActions}>
            <Button variant="tonal" onClick={onShare}>
              <IconShare />
              Enviar por WhatsApp
            </Button>
          </div>
        </div>

        {sale.savedOnlyInBrowser && (
          <p className={styles.warning} role="alert">
            O serviço local do caixa não respondeu. A venda ficou guardada à
            parte, só neste computador, e ainda precisa ser passada para ele.
            {sale.synced && ' Ela já está no sistema central.'}
          </p>
        )}

        {/* Avisos do backend: não bloqueiam a venda, só avisam o operador. */}
        {sale.stockWarnings.length > 0 && (
          <ul className={styles.stockWarnings} role="status">
            {sale.stockWarnings.map((warning, index) => (
              <li key={`${warning.productId}-${index}`}>
                {describeStockWarning(warning)}
              </li>
            ))}
          </ul>
        )}

        <div className={styles.panels}>
          <section
            ref={receiptRef}
            className={styles.receipt}
            tabIndex={-1}
            aria-labelledby="receipt-title"
          >
            <header className={styles.panelHeader}>
              <h2 id="receipt-title" className={styles.panelTitle}>
                Comprovante digital
              </h2>
              <span className={styles.numberChip}>{sale.number}</span>
            </header>
            <dl className={styles.receiptRows}>
              <div>
                <dt>Data &amp; Hora:</dt>
                <dd className={styles.strong}>
                  {formatSaleDateTime(sale.createdAt)}
                </dd>
              </div>
              <div>
                <dt>Operador:</dt>
                <dd className={styles.strong}>{sale.operatorName}</dd>
              </div>
              <div>
                <dt>Tipo de Pagamento:</dt>
                <dd className={styles.payment}>
                  <MethodIcon size={16} />
                  {PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                  {sale.receivedInCents !== null &&
                    ` (Recebido ${formatPriceInCents(sale.receivedInCents)})`}
                </dd>
              </div>
              <div>
                <dt>Subtotal ({describeLineCount(summary.lineCount)}):</dt>
                <dd className={styles.mono}>
                  {formatPriceInCents(sale.subtotalInCents)}
                </dd>
              </div>
              <div>
                <dt>Desconto aplicado:</dt>
                <dd
                  className={`${styles.mono}${sale.discountInCents > 0 ? ` ${styles.discount}` : ''}`}
                >
                  {formatDiscount(sale.discountInCents)}
                </dd>
              </div>
              <div>
                <dt>Status no Terminal:</dt>
                <dd className={styles.status}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  {syncLabel}
                </dd>
              </div>
            </dl>
            <div className={styles.totalBox}>
              <p className={styles.totalLabel}>Total pago confirmado</p>
              <p className={styles.totalValue}>
                {formatPriceInCents(sale.totalInCents)}
              </p>
              <p className={styles.change}>
                {sale.changeInCents !== null && (
                  <>
                    Troco devolvido:{' '}
                    <strong className={styles.mono}>
                      {formatPriceInCents(sale.changeInCents)}
                    </strong>{' '}
                    •{' '}
                  </>
                )}
                Sem pendência financeira
              </p>
            </div>
          </section>

          <section className={styles.items} aria-labelledby="items-title">
            <header className={styles.panelHeader}>
              <h2 id="items-title" className={styles.panelTitle}>
                Itens registrados
              </h2>
              <span className={styles.count}>{describeBagCount(summary)}</span>
            </header>
            <RegisteredLines lines={sale.lines} />
          </section>
        </div>
      </section>

      <section className={styles.nextBar} aria-labelledby="next-customer">
        <span className={styles.featureIconSmall}>
          <IconCashRegister size={24} />
        </span>
        <div className={styles.nextText}>
          <h2 id="next-customer" className={styles.nextTitle}>
            Caixa Livre • Pronto para Próximo Cliente
          </h2>
          <p className={styles.nextSub}>Leitor de código de barras pronto</p>
        </div>
        <div className={styles.nextActions}>
          <Button variant="subtle" onClick={onShowReceipt}>
            <Kbd>ESC</Kbd>
            <IconReceipt size={18} />
            Ver Cupom
          </Button>
          <Button variant="subtle" onClick={onPrint}>
            <Kbd>F8</Kbd>
            <IconPrinter size={18} />
            Imprimir Cupom
          </Button>
          <Button
            variant="primary"
            className={styles.newSale}
            onClick={onNewSale}
          >
            <Kbd tone="light">ENTER</Kbd>
            Nova Venda (F2)
            <IconArrowRight />
          </Button>
        </div>
      </section>

      {createPortal(
        <PrintableReceipt sale={sale} session={session} />,
        document.body,
      )}
    </>
  );
}
