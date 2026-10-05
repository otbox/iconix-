import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackendRequestError, requestBackend } from './backendApi.js';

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

  // Liga resolveBackendBaseUrl ao ambiente de verdade: carrega o módulo de
  // novo como no build de produção, com a VITE_API_URL informada.
  async function requestInProductionBuild(apiUrl: string) {
    vi.stubEnv('DEV', false);
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_API_URL', apiUrl);
    vi.resetModules();
    const { requestBackend: requestProductionBackend } =
      await import('./backendApi.js');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('[]'));

    await requestProductionBackend('/api/v1/catalog/products');

    return fetchSpy;
  }

  it('calls the VITE_API_URL directly', async () => {
    const fetchSpy = await requestInProductionBuild(
      'https://api.lojaes.com.br/',
    );

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.lojaes.com.br/api/v1/catalog/products',
      undefined,
    );
  });

  // O .env copiado do .env.example: o build roda no preview local, que
  // repassa /backend para o backend sem esbarrar em CORS.
  it('keeps the /backend proxy when the VITE_API_URL is this machine', async () => {
    const fetchSpy = await requestInProductionBuild('http://localhost:3000');

    expect(fetchSpy).toHaveBeenCalledWith(
      '/backend/api/v1/catalog/products',
      undefined,
    );
  });
});
