import { resolveBackendBaseUrl } from './backendBaseUrl.js';

// Proxy do Vite em desenvolvimento, VITE_API_URL no build de produção (regras
// em backendBaseUrl.ts).
export const BACKEND_BASE_PATH = resolveBackendBaseUrl({
  isDev: import.meta.env.DEV,
  configuredUrl: import.meta.env.VITE_API_URL,
});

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
