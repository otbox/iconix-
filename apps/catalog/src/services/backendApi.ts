// Prefixo que o dev server do Vite repassa para o backend real (ver
// `server.proxy` em vite.config.ts).
const DEV_PROXY_PATH = '/backend';

type BackendBaseUrlOptions = {
  isDev: boolean;
  configuredUrl: string | undefined;
};

// Mesmo padrão do ERP: no desenvolvimento as chamadas passam pelo proxy do
// Vite; no build de produção (o catálogo publicado, aberto pelo link do
// WhatsApp) não existe servidor Vite, então o front chama o backend direto
// pela URL de VITE_API_URL (o backend precisa liberar o endereço do catálogo
// em CORS_ORIGINS). Sem a variável, continua usando /backend, o que só
// funciona se a hospedagem repassar esse caminho para o backend.
export function resolveBackendBaseUrl({
  isDev,
  configuredUrl,
}: BackendBaseUrlOptions): string {
  if (isDev || !configuredUrl) return DEV_PROXY_PATH;
  return configuredUrl.replace(/\/$/, '');
}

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
