import { describe, expect, it, vi } from 'vitest';
import type { CartOrder } from './cartOrder.js';
import { placeOrder } from './placeOrder.js';
import { buildOrderMessage } from './whatsAppOrder.js';

const ANDROID_PHONE_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const WINDOWS_DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

const order: CartOrder = {
  items: [
    {
      productId: '00000000-0000-4000-8000-000000000001',
      name: 'Casaco de Lã',
      quantity: 1,
      unitPriceInCents: 8990,
    },
  ],
  totalInCents: 8990,
};

// O jsdom não abre abas; aqui só importa com que endereço window.open é
// chamado.
function mockWindowOpen() {
  return vi.spyOn(window, 'open').mockReturnValue(null);
}

describe('placeOrder', () => {
  it('opens WhatsApp Web with the order message on a computer', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      WINDOWS_DESKTOP_USER_AGENT,
    );
    const openWindow = mockWindowOpen();

    const result = placeOrder(order);

    expect(result.whatsAppUrl).toMatch(
      /^https:\/\/web\.whatsapp\.com\/send\?phone=5511973270076&text=/,
    );
    expect(new URL(result.whatsAppUrl).searchParams.get('text')).toBe(
      buildOrderMessage(order),
    );
    expect(openWindow).toHaveBeenCalledWith(
      result.whatsAppUrl,
      '_blank',
      'noopener,noreferrer',
    );
    expect(result.notice).toBe(
      'Abrimos o WhatsApp com o seu pedido. É só tocar em enviar.',
    );
  });

  it('opens the WhatsApp app on a phone', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      ANDROID_PHONE_USER_AGENT,
    );
    const openWindow = mockWindowOpen();

    const result = placeOrder(order);

    expect(result.whatsAppUrl).toMatch(
      /^https:\/\/wa\.me\/5511973270076\?text=/,
    );
    expect(new URL(result.whatsAppUrl).searchParams.get('text')).toBe(
      buildOrderMessage(order),
    );
    expect(openWindow).toHaveBeenCalledWith(
      result.whatsAppUrl,
      '_blank',
      'noopener,noreferrer',
    );
  });
});
