import { describe, expect, it, vi } from 'vitest';
import {
  BACKEND_BASE_PATH,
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

    expect(fetchSpy).toHaveBeenCalledWith(
      `${BACKEND_BASE_PATH}/api/v1/catalog/products`,
      { signal: controller.signal },
    );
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
