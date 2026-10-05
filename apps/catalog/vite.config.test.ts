import { describe, expect, it, vi } from 'vitest';
import viteConfig from './vite.config.js';

describe('vite.config', () => {
  // Um build com o backend desta máquina (o .env do .env.example) chama
  // /backend; sem o proxy no preview, a vitrine do preview não carregaria.
  it('forwards /backend to the backend in the preview of the build too', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const config = viteConfig({
      command: 'serve',
      mode: 'production',
      isPreview: true,
    });

    expect(config.preview?.proxy).toHaveProperty('/backend');
    expect(config.preview?.proxy).toBe(config.server?.proxy);
  });
});
