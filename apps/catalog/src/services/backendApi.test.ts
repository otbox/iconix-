import { describe, expect, it, vi } from 'vitest';
import {
  BACKEND_BASE_PATH,
  BackendRequestError,
  requestBackend,
} from './backendApi.js';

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
