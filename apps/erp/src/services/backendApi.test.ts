import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BACKEND_BASE_PATH,
  BackendRequestError,
  fetchBackendHealth,
} from './backendApi.js';

describe('backend URL configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    [true, 'https://api.example.test', '/backend'],
    [false, ' https://api.example.test/// ', 'https://api.example.test'],
    [false, '', '/backend'],
    [false, undefined, '/backend'],
  ])(
    'resolves the URL with DEV=%s and VITE_API_URL=%s',
    async (dev, url, expected) => {
      vi.stubEnv('DEV', dev);
      vi.stubEnv('VITE_API_URL', url);
      vi.resetModules();
      const { BACKEND_BASE_PATH } = await import('./backendApi.js');
      expect(BACKEND_BASE_PATH).toBe(expected);
    },
  );
});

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
