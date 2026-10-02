import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BackendRequestError,
  requestBackend,
  resolveBackendBaseUrl,
} from './backendApi.js';

describe('resolveBackendBaseUrl', () => {
  it('uses the dev server proxy during development', () => {
    expect(
      resolveBackendBaseUrl({
        isDev: true,
        configuredUrl: 'http://localhost:3000',
      }),
    ).toBe('/backend');
  });

  it('calls the configured backend URL in the production build', () => {
    expect(
      resolveBackendBaseUrl({
        isDev: false,
        configuredUrl: 'https://api.lojaes.com.br/',
      }),
    ).toBe('https://api.lojaes.com.br');
  });

  it('falls back to /backend when the production build has no URL configured', () => {
    expect(
      resolveBackendBaseUrl({ isDev: false, configuredUrl: undefined }),
    ).toBe('/backend');
  });
});

describe('requestBackend', () => {
  it('calls the backend through the dev server proxy prefix', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('[]'));
    const controller = new AbortController();

    await requestBackend('/api/v1/catalog/products', {
      signal: controller.signal,
    });

    // Nos testes o Vitest roda como desenvolvimento: as chamadas usam o proxy.
    expect(fetchSpy).toHaveBeenCalledWith('/backend/api/v1/catalog/products', {
      signal: controller.signal,
    });
  });

  it('throws a BackendRequestError with the status when the backend responds with an error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 503 }),
    );

    const request = requestBackend('/api/v1/catalog/products');

    await expect(request).rejects.toBeInstanceOf(BackendRequestError);
    await expect(request).rejects.toMatchObject({ status: 503 });
  });
});

describe('backend address in the production build', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  // Liga resolveBackendBaseUrl ao ambiente de verdade: no build, o catálogo
  // chama a VITE_API_URL direto, sem o prefixo do proxy.
  it('calls the VITE_API_URL directly', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_API_URL', 'https://api.lojaes.com.br/');
    vi.resetModules();
    const { requestBackend: requestProductionBackend } =
      await import('./backendApi.js');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('[]'));

    await requestProductionBackend('/api/v1/catalog/products');

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.lojaes.com.br/api/v1/catalog/products',
      undefined,
    );
  });
});
