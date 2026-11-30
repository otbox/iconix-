import { formatPriceInCents } from '../money/money.js';
import { describeLineCount, lineTotalInCents } from './cart.js';
import { PAYMENT_METHOD_LABELS } from './payment.js';
import type { RegisteredSale } from './sale.types.js';

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
});
const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "Hoje, 14:32" como no Figma; em outro dia, "04/10/2026, 14:32". */
export function formatSaleDateTime(isoDate: string, now = new Date()): string {
  const date = new Date(isoDate);
  const day = isSameDay(date, now) ? 'Hoje' : dateFormatter.format(date);
  return `${day}, ${timeFormatter.format(date)}`;
}

/** "- R$ 21,50", como o desconto aparece no comprovante. */
export function formatDiscount(discountInCents: number): string {
  return discountInCents > 0
    ? `- ${formatPriceInCents(discountInCents)}`
    : formatPriceInCents(0);
}

/**
 * Texto do cupom não fiscal, usado no envio por WhatsApp. Não é documento
 * fiscal: o cabeçalho deixa isso claro para o cliente.
 */
export function buildReceiptText(
  sale: RegisteredSale,
  storeName: string,
): string {
  const itemLines = sale.lines.map(
    (line) =>
      `${line.quantity}x ${line.product.name} — ${formatPriceInCents(
        lineTotalInCents(line),
      )}`,
  );
  const createdAt = new Date(sale.createdAt);

  return [
    `${storeName} — Cupom não fiscal`,
    `Venda #${sale.number} • ${dateFormatter.format(createdAt)} ${timeFormatter.format(createdAt)}`,
    `Operador: ${sale.operatorName}`,
    '',
    ...itemLines,
    '',
    `Subtotal (${describeLineCount(sale.lines.length)}): ${formatPriceInCents(sale.subtotalInCents)}`,
    `Desconto: ${formatDiscount(sale.discountInCents)}`,
    `Total pago: ${formatPriceInCents(sale.totalInCents)}`,
    describePayment(sale),
  ].join('\n');
}

/**
 * "Dinheiro: recebido R$ 50,00 • troco R$ 20,00" no dinheiro; no Pix e no
 * cartão, só a forma ("Pagamento: Pix").
 */
export function describePayment(
  sale: Pick<
    RegisteredSale,
    'paymentMethod' | 'receivedInCents' | 'changeInCents'
  >,
): string {
  const label = PAYMENT_METHOD_LABELS[sale.paymentMethod];
  if (sale.receivedInCents === null) return `Pagamento: ${label}`;
  return `${label}: recebido ${formatPriceInCents(
    sale.receivedInCents,
  )} • troco ${formatPriceInCents(sale.changeInCents ?? 0)}`;
}

/**
 * Link do WhatsApp com o cupom já escrito. Sem número de destino, o próprio
 * WhatsApp pede para escolher a conversa (o PDV ainda não pede o telefone).
 */
export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
