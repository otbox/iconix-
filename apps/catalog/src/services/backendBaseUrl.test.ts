import { describe, expect, it } from 'vitest';
import { isLocalMachineUrl, resolveBackendBaseUrl } from './backendBaseUrl.js';

describe('resolveBackendBaseUrl', () => {
  it('uses the dev server proxy during development', () => {
    expect(
      resolveBackendBaseUrl({
        isDev: true,
        configuredUrl: 'https://api.lojaes.com.br',
      }),
    ).toBe('/backend');
  });

  it('calls the configured backend URL in the production build', () => {
    expect(
      resolveBackendBaseUrl({
        isDev: false,
        configuredUrl: ' https://api.lojaes.com.br/ ',
      }),
    ).toBe('https://api.lojaes.com.br');
  });

  it('falls back to /backend when the production build has no URL configured', () => {
    expect(
      resolveBackendBaseUrl({ isDev: false, configuredUrl: undefined }),
    ).toBe('/backend');
    expect(resolveBackendBaseUrl({ isDev: false, configuredUrl: '' })).toBe(
      '/backend',
    );
  });

  // Um build com o backend desta máquina só roda no preview local, que
  // repassa /backend; chamar direto esbarraria no CORS do backend.
  it('keeps /backend in the production build when the URL is this machine', () => {
    expect(
      resolveBackendBaseUrl({
        isDev: false,
        configuredUrl: 'http://localhost:3000',
      }),
    ).toBe('/backend');
  });
});

describe('isLocalMachineUrl', () => {
  it.each([
    'http://localhost:3000',
    'http://api.localhost:3000',
    'http://127.0.0.1:3000',
    'http://[::1]:3000',
  ])('recognizes %s as this machine', (url) => {
    expect(isLocalMachineUrl(url)).toBe(true);
  });

  it.each([
    'https://api.lojaes.com.br',
    'http://192.168.0.10:3000',
    'https://localhost.lojaes.com.br',
    '/api',
  ])('does not treat %s as this machine', (url) => {
    expect(isLocalMachineUrl(url)).toBe(false);
  });
});
