import { describe, expect, it, vi } from 'vitest';
import {
  buildRestockAlertMessage,
  requestRestockAlert,
  validateRestockContact,
} from './restockRequest.js';

const IPHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';

const request = {
  productName: 'Casaco de Lã',
  referenceCode: 'LJ-4491',
  contact: ' maria@exemplo.com ',
};

describe('validateRestockContact', () => {
  it.each([
    'maria@exemplo.com',
    'joao.silva@empresa.com.br',
    '11973270076',
    '(11) 97327-0076',
    '+55 11 97327-0076',
    '11 3456.7890',
  ])('accepts %s', (contact) => {
    expect(validateRestockContact(contact)).toBeNull();
  });

  it.each(['', '   '])(
    'asks for the contact when the field is empty',
    (contact) => {
      expect(validateRestockContact(contact)).toBe(
        'Digite seu WhatsApp ou e-mail.',
      );
    },
  );

  it.each([
    'maria',
    'maria@',
    'maria@exemplo',
    'maria @exemplo.com',
    '97327-0076',
    '+55 11 97327-0076 0',
    '11 9732a-0076',
  ])('rejects %s', (contact) => {
    expect(validateRestockContact(contact)).toBe(
      'Digite um WhatsApp com DDD ou um e-mail válido.',
    );
  });
});

describe('buildRestockAlertMessage', () => {
  it('asks to be warned about the product, with its code and the contact', () => {
    expect(buildRestockAlertMessage(request)).toBe(
      'Quero ser avisado quando o Casaco de Lã (Cód: #LJ-4491) voltar ao estoque. Meu contato: maria@exemplo.com',
    );
  });
});

describe('requestRestockAlert', () => {
  it('opens the store chat with the restock message', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE_USER_AGENT);
    // O jsdom não abre abas; aqui só importa com que endereço window.open é
    // chamado.
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null);

    const result = requestRestockAlert(request);

    expect(result.whatsAppUrl).toMatch(/^https:\/\/wa\.me\/5511973270076\?/);
    expect(new URL(result.whatsAppUrl).searchParams.get('text')).toBe(
      buildRestockAlertMessage(request),
    );
    expect(openWindow).toHaveBeenCalledWith(
      result.whatsAppUrl,
      '_blank',
      'noopener,noreferrer',
    );
    expect(result.notice).toBe(
      'Abrimos o WhatsApp com o seu pedido de aviso. É só tocar em enviar.',
    );
  });
});
