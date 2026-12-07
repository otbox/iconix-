import { afterEach, describe, expect, it } from 'vitest';
import { getCorsOrigins } from './app.config.js';

const original = process.env.CORS_ORIGINS;

afterEach(() => {
  if (original === undefined) {
    delete process.env.CORS_ORIGINS;
  } else {
    process.env.CORS_ORIGINS = original;
  }
});

describe('getCorsOrigins', () => {
  it('libera as origens de desenvolvimento e as do app Tauri por padrão', () => {
    delete process.env.CORS_ORIGINS;

    expect(getCorsOrigins()).toEqual(
      expect.arrayContaining([
        'http://localhost:5174',
        'http://localhost:5175',
        'http://localhost:3001',
        'tauri://localhost',
        'http://tauri.localhost',
      ]),
    );
  });

  it('mantém as origens configuradas e acrescenta as do Tauri', () => {
    process.env.CORS_ORIGINS =
      ' https://erp.exemplo.com , https://catalogo.exemplo.com ';

    expect(getCorsOrigins()).toEqual([
      'https://erp.exemplo.com',
      'https://catalogo.exemplo.com',
      'tauri://localhost',
      'http://tauri.localhost',
    ]);
  });

  it('não repete uma origem do Tauri já configurada', () => {
    process.env.CORS_ORIGINS = 'tauri://localhost,https://erp.exemplo.com';

    expect(getCorsOrigins()).toEqual([
      'tauri://localhost',
      'https://erp.exemplo.com',
      'http://tauri.localhost',
    ]);
  });
});
