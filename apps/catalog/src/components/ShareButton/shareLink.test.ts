import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareLink } from './shareLink.js';

const shareData = {
  title: 'Casaco de Lã',
  url: 'https://catalogo.test/produtos/00000000-0000-4000-8000-000000000001',
};

// O jsdom não tem Web Share API nem área de transferência: cada teste monta
// o navegador que quer simular.
function setNavigatorFeature(name: 'share' | 'clipboard', value: unknown) {
  Object.defineProperty(navigator, name, { value, configurable: true });
}

afterEach(() => {
  setNavigatorFeature('share', undefined);
  setNavigatorFeature('clipboard', undefined);
});

describe('shareLink', () => {
  it('opens the native share sheet when the browser has it', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigatorFeature('share', share);

    expect(await shareLink(shareData)).toEqual({ outcome: 'shared' });
    expect(share).toHaveBeenCalledWith(shareData);
  });

  it('does nothing else when the customer cancels the share sheet', async () => {
    setNavigatorFeature(
      'share',
      vi.fn().mockRejectedValue(new DOMException('cancelado', 'AbortError')),
    );
    const writeText = vi.fn();
    setNavigatorFeature('clipboard', { writeText });

    expect(await shareLink(shareData)).toEqual({ outcome: 'cancelled' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link when there is no native share', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigatorFeature('clipboard', { writeText });

    expect(await shareLink(shareData)).toEqual({ outcome: 'copied' });
    expect(writeText).toHaveBeenCalledWith(shareData.url);
  });

  it('falls back to copying when the native share fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setNavigatorFeature(
      'share',
      vi.fn().mockRejectedValue(new DOMException('negado', 'NotAllowedError')),
    );
    setNavigatorFeature('clipboard', {
      writeText: vi.fn().mockResolvedValue(undefined),
    });

    expect(await shareLink(shareData)).toEqual({ outcome: 'copied' });
  });

  it('returns the link to be copied by hand when nothing else works', async () => {
    expect(await shareLink(shareData)).toEqual({
      outcome: 'manual',
      url: shareData.url,
    });
  });
});
