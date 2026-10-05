import { describe, expect, it } from 'vitest';
import type { CartOrder } from './cartOrder.js';
import { buildOrderMessage } from './whatsAppOrder.js';

// O Intl separa "R$" do valor com um espaço não separável (U+00A0).
function normalizeSpaces(text: string): string {
  return text.replace(/ /g, ' ');
}

describe('buildOrderMessage', () => {
  it('greets the store and lists each item with quantity, name and value, plus the total', () => {
    const order: CartOrder = {
      items: [
        {
          productId: '00000000-0000-4000-8000-000000000003',
          name: 'Relógio Simples',
          quantity: 2,
          unitPriceInCents: 6500,
        },
        {
          productId: '00000000-0000-4000-8000-000000000001',
          name: 'Casaco de Lã',
          quantity: 1,
          unitPriceInCents: 8990,
        },
      ],
      totalInCents: 21990,
    };

    expect(normalizeSpaces(buildOrderMessage(order))).toBe(
      [
        'Olá, Loja ES! Quero fazer este pedido pelo catálogo:',
        '',
        // 2 × 65,00
        '- 2x Relógio Simples — R$ 130,00',
        '- 1x Casaco de Lã — R$ 89,90',
        '',
        'Total estimado: R$ 219,90',
      ].join('\n'),
    );
  });
});
