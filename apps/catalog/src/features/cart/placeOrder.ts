import type { CartOrder } from './cartOrder.js';
import {
  buildOrderMessage,
  buildWhatsAppUrl,
  isMobileDevice,
} from './whatsAppOrder.js';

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
  const whatsAppUrl = buildWhatsAppUrl(buildOrderMessage(order), {
    mobile: isMobileDevice(),
  });

  // noopener: a aba do WhatsApp não ganha acesso a esta (window.opener). Com
  // ele, window.open sempre devolve null, então não dá para saber se o
  // navegador bloqueou a aba; por isso o link volta para a página mostrar.
  window.open(whatsAppUrl, '_blank', 'noopener,noreferrer');

  return { notice: ORDER_SENT_NOTICE, whatsAppUrl };
}
