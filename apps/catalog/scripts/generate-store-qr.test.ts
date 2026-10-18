import { describe, expect, it } from 'vitest';
import {
  PNG_WIDTH,
  generateStoreQr,
  validateStoreQrUrl,
} from './generate-store-qr.ts';

describe('validateStoreQrUrl', () => {
  it('aceita um endereço público com HTTPS', () => {
    expect(validateStoreQrUrl('  https://catalogo.lojaes.com.br  ')).toBe(
      'https://catalogo.lojaes.com.br',
    );
  });

  it.each([undefined, '', '   '])('recusa URL vazia (%j)', (url) => {
    expect(() => validateStoreQrUrl(url)).toThrow(/VITE_PUBLIC_URL/);
  });

  it('recusa texto que não é URL completa', () => {
    expect(() => validateStoreQrUrl('catalogo.lojaes.com.br')).toThrow(
      /URL completa/,
    );
  });

  it('recusa endereço sem HTTPS', () => {
    expect(() => validateStoreQrUrl('http://catalogo.lojaes.com.br')).toThrow(
      /HTTPS/,
    );
  });

  it.each([
    'https://localhost:5173',
    'https://127.0.0.1',
    'https://loja.localhost',
  ])('recusa endereço desta máquina (%s)', (url) => {
    expect(() => validateStoreQrUrl(url)).toThrow(/desta máquina/);
  });
});

describe('generateStoreQr', () => {
  it('gera SVG preto sobre branco e PNG com pelo menos 1000 px', async () => {
    const { svg, png } = await generateStoreQr(
      'https://catalogo.lojaes.com.br',
    );

    expect(svg).toContain('<svg');
    expect(svg).toContain('#ffffff');
    expect(svg).toContain('#000000');

    // Assinatura do PNG e largura/altura no cabeçalho IHDR.
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBeGreaterThanOrEqual(1000);
    expect(png.readUInt32BE(20)).toBe(png.readUInt32BE(16));
    expect(PNG_WIDTH).toBeGreaterThanOrEqual(1000);
  });

  it('não gera nada com URL inválida', async () => {
    await expect(generateStoreQr('http://localhost:5173')).rejects.toThrow();
  });
});
