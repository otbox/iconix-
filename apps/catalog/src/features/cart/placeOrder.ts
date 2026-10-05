import { openWhatsAppChat } from '../whatsapp/whatsAppLink.js';
import type { CartOrder } from './cartOrder.js';
import { buildOrderMessage } from './whatsAppOrder.js';

export type PlaceOrderResult = {
  /** Aviso para mostrar ao cliente depois de tocar em "Pedir". */
  notice: string;
  /** Link do WhatsApp com o pedido, para o caso de a aba nova não abrir. */
  whatsAppUrl: string;
};

const ORDER_SENT_NOTICE =
  'Abrimos o WhatsApp com o seu pedido. É só tocar em enviar.';

// Abre o WhatsApp da loja com a mensagem do pedido já escrita; falta só o
// cliente tocar em enviar. Precisa ser chamada direto no clique do "Pedir":
// fora de um gesto do cliente, o navegador bloqueia a aba nova.
export function placeOrder(order: CartOrder): PlaceOrderResult {
  const whatsAppUrl = openWhatsAppChat(buildOrderMessage(order));
  return { notice: ORDER_SENT_NOTICE, whatsAppUrl };
}
