// A pdv-local-api roda no próprio computador do caixa (sidecar do Tauri, ou
// `pnpm dev:pdv`), com CORS liberado. Por isso o PDV chama a URL direto.
// 127.0.0.1, e não localhost: no Windows o localhost pode resolver para IPv6
// (::1), que não alcança o sidecar escutando em IPv4.
export const LOCAL_API_URL = (
  import.meta.env.VITE_LOCAL_API_URL?.trim() || 'http://127.0.0.1:3001'
).replace(/\/+$/, '');

// Se a API local não responder logo, o caixa não pode ficar travado: a venda
// segue guardada no navegador.
const REQUEST_TIMEOUT_MS = 4000;

export class LocalApiError extends Error {
  /** Código HTTP quando a API respondeu com erro; ausente quando não respondeu. */
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'LocalApiError';
    this.status = status;
  }
}

function timeoutSignal(): AbortSignal | undefined {
  return typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    : undefined;
}

async function readErrorDetail(
  response: Response,
): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    return Array.isArray(body.message) ? body.message.join(' ') : body.message;
  } catch {
    return undefined;
  }
}

export async function requestLocalApi(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${LOCAL_API_URL}${path}`, {
      ...init,
      signal: timeoutSignal(),
    });
  } catch {
    throw new LocalApiError(`A API local não respondeu em ${LOCAL_API_URL}`);
  }

  if (!response.ok) {
    throw new LocalApiError(
      (await readErrorDetail(response)) ??
        `A API local respondeu ${response.status} em ${path}`,
      response.status,
    );
  }

  return response;
}
