import { describe, expect, it, vi } from 'vitest';
import { placeOrder } from './placeOrder.js';

describe('placeOrder', () => {
  // Até a US-08 existir, "Pedir" só avisa que o envio está em construção.
  it('tells the customer that sending the order is not available yet', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});

    const result = placeOrder({
      items: [
        {
          productId: '00000000-0000-4000-8000-000000000001',
          name: 'Casaco de Lã',
          quantity: 1,
          unitPriceInCents: 8990,
        },
      ],
      totalInCents: 8990,
    });

    expect(result.notice).toBe(
      'O envio do pedido pelo WhatsApp ainda está em construção.',
    );
  });
});
