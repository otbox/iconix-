import { describe, expect, it, vi } from 'vitest';
import {
  BACKEND_BASE_PATH,
  BackendRequestError,
  fetchBackendHealth,
} from './backendApi.js';

describe('fetchBackendHealth', () => {
  it('calls the health check endpoint through the backend proxy', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('Hello World!'));

    const message = await fetchBackendHealth();

    expect(fetchSpy).toHaveBeenCalledWith(`${BACKEND_BASE_PATH}/`, {
      signal: undefined,
    });
    expect(message).toBe('Hello World!');
  });

  it('throws a BackendRequestError when the backend responds with an error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 503 }),
    );

    await expect(fetchBackendHealth()).rejects.toBeInstanceOf(
      BackendRequestError,
    );
  });
});
