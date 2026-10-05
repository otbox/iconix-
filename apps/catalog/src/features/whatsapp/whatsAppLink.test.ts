import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildWhatsAppUrl,
  isMobileDevice,
  openWhatsAppChat,
} from './whatsAppLink.js';

const ANDROID_PHONE_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const ANDROID_TABLET_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const IPHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';
const WINDOWS_DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

function mockUserAgent(userAgent: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
}

// O jsdom não tem userAgentData (só os navegadores do Chromium têm).
function mockUserAgentData(mobile: boolean) {
  Object.defineProperty(navigator, 'userAgentData', {
    value: { mobile },
    configurable: true,
  });
}

describe('buildWhatsAppUrl', () => {
  // "&" no meio do texto cortaria a mensagem se não fosse codificado.
  const message = 'Olá!\n- 1x Anel & Brinco';
  const encodedMessage = 'Ol%C3%A1!%0A-%201x%20Anel%20%26%20Brinco';

  it('opens the WhatsApp app (wa.me) on a phone', () => {
    expect(buildWhatsAppUrl(message, { mobile: true })).toBe(
      `https://wa.me/5511973270076?text=${encodedMessage}`,
    );
  });

  it('opens WhatsApp Web on a computer', () => {
    expect(buildWhatsAppUrl(message, { mobile: false })).toBe(
      `https://web.whatsapp.com/send?phone=5511973270076&text=${encodedMessage}`,
    );
  });
});

describe('isMobileDevice', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'userAgentData');
  });

  it.each([
    ['an Android phone', ANDROID_PHONE_USER_AGENT],
    ['an iPhone', IPHONE_USER_AGENT],
  ])('detects %s', (_device, userAgent) => {
    mockUserAgent(userAgent);

    expect(isMobileDevice()).toBe(true);
  });

  it('treats a desktop browser as a computer', () => {
    mockUserAgent(WINDOWS_DESKTOP_USER_AGENT);

    expect(isMobileDevice()).toBe(false);
  });

  it('detects a phone from the browser hint (userAgentData)', () => {
    mockUserAgent(WINDOWS_DESKTOP_USER_AGENT);
    mockUserAgentData(true);

    expect(isMobileDevice()).toBe(true);
  });

  // No Chromium, userAgentData.mobile é falso nos tablets Android.
  it('still detects an Android tablet when the browser hint says it is not a phone', () => {
    mockUserAgent(ANDROID_TABLET_USER_AGENT);
    mockUserAgentData(false);

    expect(isMobileDevice()).toBe(true);
  });
});

describe('openWhatsAppChat', () => {
  it('opens the chat with the message in a new tab and returns the link as a fallback', () => {
    mockUserAgent(ANDROID_PHONE_USER_AGENT);
    // O jsdom não abre abas; aqui só importa com que endereço window.open é
    // chamado.
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null);

    const whatsAppUrl = openWhatsAppChat('Olá, Loja ES!');

    expect(whatsAppUrl).toBe(
      'https://wa.me/5511973270076?text=Ol%C3%A1%2C%20Loja%20ES!',
    );
    expect(openWindow).toHaveBeenCalledWith(
      whatsAppUrl,
      '_blank',
      'noopener,noreferrer',
    );
  });
});
