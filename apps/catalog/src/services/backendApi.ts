// Toda chamada ao backend passa por este prefixo, que o dev server do Vite
// repassa para o backend real (ver `server.proxy` em vite.config.ts).
export const BACKEND_BASE_PATH = '/backend';

// O backend expõe o health check na raiz, fora do prefixo `/api/v1`.
const HEALTH_CHECK_PATH = '/';

export class BackendRequestError extends Error {
  readonly status: number;

  constructor(status: number, path: string) {
    super(`O backend respondeu ${status} em ${path}`);
    this.name = 'BackendRequestError';
    this.status = status;
  }
}

export async function requestBackend(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const response = await fetch(`${BACKEND_BASE_PATH}${path}`, init);

  if (!response.ok) {
    throw new BackendRequestError(response.status, path);
  }

  return response;
}

export async function fetchBackendHealth(
  signal?: AbortSignal,
): Promise<string> {
  const response = await requestBackend(HEALTH_CHECK_PATH, { signal });
  return response.text();
}
