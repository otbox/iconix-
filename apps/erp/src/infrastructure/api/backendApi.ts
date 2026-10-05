// Em desenvolvimento, o proxy do Vite encaminha as chamadas. No build web,
// use VITE_API_URL ou configure /backend no proxy reverso da hospedagem.
export const BACKEND_BASE_PATH = import.meta.env.DEV
  ? '/backend'
  : (import.meta.env.VITE_API_URL?.trim() || '/backend').replace(/\/+$/, '');

export class BackendRequestError extends Error {
  readonly status: number;

  constructor(status: number, path: string, detail?: string) {
    super(detail || `O backend respondeu ${status} em ${path}`);
    this.name = 'BackendRequestError';
    this.status = status;
  }
}

// Códigos de erro do backend que o ERP trata de um jeito próprio.
export const HTTP_STATUS = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
} as const;

/** A requisição chegou ao backend e ele a recusou com este código. */
export function hasBackendStatus(
  error: unknown,
  status: number,
): error is BackendRequestError {
  return error instanceof BackendRequestError && error.status === status;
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
