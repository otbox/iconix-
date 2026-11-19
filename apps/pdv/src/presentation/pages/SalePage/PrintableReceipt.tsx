import { formatPriceInCents } from '../../../domain/money/money.js';
import {
  describeLineCount,
  lineTotalInCents,
} from '../../../domain/sale/cart.js';
import { PAYMENT_METHOD_LABELS } from '../../../domain/sale/payment.js';
import {
  formatDiscount,
  formatSaleDateTime,
} from '../../../domain/sale/receipt.js';
import type { RegisteredSale } from '../../../domain/sale/sale.types.js';
import type { TerminalSession } from '../../../domain/terminal/terminalSession.types.js';
import styles from './PrintableReceipt.module.css';

type PrintableReceiptProps = {
  sale: RegisteredSale;
  session: TerminalSession;
};

/**
 * Cupom não fiscal da impressão (F8). Fica fora do #root e só aparece no
 * window.print(): a folha sai só com o cupom, sem a moldura do caixa.
 */
export function PrintableReceipt({ sale, session }: PrintableReceiptProps) {
  return (
    <div className={`print-only ${styles.receipt}`} aria-hidden="true">
      <p className={styles.center}>
        <strong>{session.storeBrand}</strong>
        <br />
        {session.storeName}
        <br />
        CUPOM NÃO FISCAL
      </p>
      <p>
        Venda #{sale.number}
        <br />
        {formatSaleDateTime(sale.createdAt)} • {session.terminalLabel}
        <br />
        Operador: {sale.operatorName}
      </p>
      <table className={styles.items}>
        <tbody>
          {sale.lines.map((line) => (
            <tr key={line.product.id}>
              <td>
                {line.quantity}x {line.product.name}
                <br />#{line.product.code} •{' '}
                {formatPriceInCents(line.product.priceInCents)} cada
              </td>
              <td className={styles.amount}>
                {formatPriceInCents(lineTotalInCents(line))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className={styles.totals}>
        <div>
          <dt>Subtotal ({describeLineCount(sale.lines.length)})</dt>
          <dd>{formatPriceInCents(sale.subtotalInCents)}</dd>
        </div>
        <div>
          <dt>Desconto</dt>
          <dd>{formatDiscount(sale.discountInCents)}</dd>
        </div>
        <div className={styles.grandTotal}>
          <dt>Total pago</dt>
          <dd>{formatPriceInCents(sale.totalInCents)}</dd>
        </div>
        <div>
          <dt>Pagamento</dt>
          <dd>{PAYMENT_METHOD_LABELS[sale.paymentMethod]}</dd>
        </div>
        {sale.receivedInCents !== null && (
          <div>
            <dt>Recebido</dt>
            <dd>{formatPriceInCents(sale.receivedInCents)}</dd>
          </div>
        )}
        {sale.changeInCents !== null && (
          <div>
            <dt>Troco</dt>
            <dd>{formatPriceInCents(sale.changeInCents)}</dd>
          </div>
        )}
      </dl>
      <p className={styles.center}>
        {sale.synced ? 'Venda enviada' : 'Pendente de envio'} • Obrigado pela
        preferência!
      </p>
    </div>
  );
}
