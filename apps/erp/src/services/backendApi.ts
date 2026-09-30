// No desenvolvimento, o Vite repassa este prefixo para o backend. Na versão
// desktop empacotada não existe servidor Vite, então o WebView usa a URL real.
export const BACKEND_BASE_PATH = import.meta.env.DEV
  ? '/backend'
  : (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:3000').replace(
      /\/$/,
      '',
    );

// O backend expõe o health check na raiz, fora do prefixo `/api/v1`.
const HEALTH_CHECK_PATH = '/';

export class BackendRequestError extends Error {
  readonly status: number;

  constructor(status: number, path: string, detail?: string) {
    super(detail || `O backend respondeu ${status} em ${path}`);
    this.name = 'BackendRequestError';
    this.status = status;
  }
}

async function readErrorDetail(
  response: Response,
): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    const message = body.message;

    return Array.isArray(message) ? message.join(' ') : message;
  } catch {
    return undefined;
  }
}

export async function requestBackend(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const response = await fetch(`${BACKEND_BASE_PATH}${path}`, init);

  if (!response.ok) {
    throw new BackendRequestError(
      response.status,
      path,
      await readErrorDetail(response),
    );
  }

  return response;
}

export async function fetchBackendHealth(
  signal?: AbortSignal,
): Promise<string> {
  const response = await requestBackend(HEALTH_CHECK_PATH, { signal });
  return response.text();
}
