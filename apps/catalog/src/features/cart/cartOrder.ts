import type { CartSummary } from './cartSummary.js';

// Pedido montado a partir do carrinho: é o que o envio da US-08 (WhatsApp)
// recebe. Leva nome e preço do momento do pedido, para a mensagem não
// depender de buscar o catálogo de novo.
export type CartOrderItem = {
  productId: string;
  name: string;
  quantity: number;
  unitPriceInCents: number;
};

export type CartOrder = {
  items: CartOrderItem[];
  totalInCents: number;
};

// Só entram os produtos que ainda estão no catálogo e em estoque; os que
// saíram ou esgotaram não podem ser pedidos.
export function buildCartOrder(summary: CartSummary): CartOrder {
  const items = summary.lines.flatMap((line): CartOrderItem[] =>
    line.status === 'available'
      ? [
          {
            productId: line.product.id,
            name: line.product.name,
            quantity: line.quantity,
            unitPriceInCents: line.product.cashPrice,
          },
        ]
      : [],
  );

  return { items, totalInCents: summary.totalInCents };
}
