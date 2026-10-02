import type { CartOrder } from './cartOrder.js';

export type PlaceOrderResult = {
  /** Aviso para mostrar ao cliente depois de tocar em "Pedir". */
  notice: string;
};

// Ponto de integração com a US-08, que vai enviar o pedido pelo WhatsApp.
// Por enquanto o envio não existe: a função só devolve um aviso. A US-08
// troca o corpo desta função sem precisar mexer na página do carrinho.
export function placeOrder(order: CartOrder): PlaceOrderResult {
  console.info('Pedido montado; o envio pelo WhatsApp ainda não existe', {
    order,
  });

  return {
    notice: 'O envio do pedido pelo WhatsApp ainda está em construção.',
  };
}
