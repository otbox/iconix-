// Toda chamada ao backend passa por este prefixo, que o dev server do Vite
// repassa para o backend real (ver `server.proxy` em vite.config.ts).
export const BACKEND_BASE_PATH = '/backend';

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
