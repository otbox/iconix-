import { formatPriceInCents } from '../products/formatPrice.js';
import type { CartOrder } from './cartOrder.js';

// O número da loja e o link do WhatsApp ficam em features/whatsapp, porque a
// página do produto também abre a conversa. Aqui fica só a mensagem do
// pedido.

const ORDER_GREETING = 'Olá, Loja ES! Quero fazer este pedido pelo catálogo:';

// O valor de cada linha é o da quantidade toda (quantidade × preço), para o
// Sergio conferir a conta sem calcular.
export function buildOrderMessage(order: CartOrder): string {
  const itemLines = order.items.map(
    ({ name, quantity, unitPriceInCents }) =>
      `- ${quantity}x ${name} — ${formatPriceInCents(quantity * unitPriceInCents)}`,
  );

  return [
    ORDER_GREETING,
    '',
    ...itemLines,
    '',
    `Total estimado: ${formatPriceInCents(order.totalInCents)}`,
  ].join('\n');
}
