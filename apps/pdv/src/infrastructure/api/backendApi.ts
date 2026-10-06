// Backend principal (apps/backend), como no ERP e no catálogo. Em
// desenvolvimento, o proxy do Vite encaminha /backend (vite.config.ts). No
// build, o caixa chama a VITE_API_URL direto: a janela do Tauri não tem proxy.
export const BACKEND_BASE_PATH = import.meta.env.DEV
  ? '/backend'
  : (import.meta.env.VITE_API_URL?.trim() || 'http://localhost:3000').replace(
      /\/+$/,
      '',
    );

// Sem resposta logo, o caixa segue sem o backend: os produtos de exemplo na
// carga e a venda pendente no envio.
const REQUEST_TIMEOUT_MS = 5000;

export class BackendError extends Error {
  /** Código HTTP quando o backend respondeu com erro; ausente quando não respondeu. */
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'BackendError';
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

export async function requestBackend(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${BACKEND_BASE_PATH}${path}`, {
      ...init,
      signal: timeoutSignal(),
    });
  } catch {
    throw new BackendError('O sistema central não respondeu.');
  }

  if (!response.ok) {
    throw new BackendError(
      (await readErrorDetail(response)) ??
        `O sistema central respondeu ${response.status} em ${path}`,
      response.status,
    );
  }

  return response;
}
