import type { AuthSession } from '../../domain/session/session.types.js';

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
  UNAUTHORIZED: 401,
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

// ── Sessão ──────────────────────────────────────────────────────────────
// O access token (15 minutos) fica só em memória, nunca no localStorage: um
// script injetado na página não o encontra guardado. Recarregar a página o
// apaga, e o refresh token, num cookie httpOnly, consegue outro.
export const AUTH_PATHS = {
  login: '/api/v1/auth/login',
  refresh: '/api/v1/auth/refresh',
  logout: '/api/v1/auth/logout',
} as const;

// O cookie de refresh só vale nestas rotas (Path=/api/v1/auth no backend).
const AUTH_PATH_PREFIX = '/api/v1/auth/';

let accessToken: string | null = null;
let pendingRefresh: Promise<AuthSession | null> | null = null;
const sessionExpiredListeners = new Set<() => void>();

export function setAccessToken(token: string): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}

/** Avisa quando a sessão acaba sem volta (refresh recusado). */
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

/**
 * Pede outro access token pelo cookie de refresh. null quando não há sessão
 * (401); erro de rede ou do servidor sobe como exceção. O backend aceita cada
 * refresh token uma vez (com 10 s de tolerância), então os pedidos não saem
 * juntos: na mesma aba, chamadas ao mesmo tempo dividem um pedido só; entre
 * abas, a trava faz cada uma esperar a anterior e usar o cookie já trocado.
 */
export function refreshAccessToken(): Promise<AuthSession | null> {
  pendingRefresh ??= withRefreshLock(requestRefresh).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

// Trava com nome, compartilhada por todas as abas do ERP (Web Locks API). Só
// existe em HTTPS e em localhost; sem ela, o pedido sai direto, e a
// tolerância do backend cobre duas abas renovando juntas.
const REFRESH_LOCK_NAME = 'iconix-erp-refresh';

function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks: LockManager | undefined = globalThis.navigator?.locks;
  if (!locks) return task();
  return locks.request(REFRESH_LOCK_NAME, () => task());
}

async function requestRefresh(): Promise<AuthSession | null> {
  const response = await sendRequest(AUTH_PATHS.refresh, { method: 'POST' });
  if (response.status === HTTP_STATUS.UNAUTHORIZED) {
    accessToken = null;
    return null;
  }
  if (!response.ok) {
    throw new BackendRequestError(
      response.status,
      AUTH_PATHS.refresh,
      await readErrorDetail(response),
    );
  }

  const session = (await response.json()) as AuthSession;
  accessToken = session.accessToken;
  return session;
}

function sendRequest(path: string, init?: RequestInit): Promise<Response> {
  const isAuthRoute = path.startsWith(AUTH_PATH_PREFIX);
  // credentials: 'include' leva o cookie também quando o backend está em
  // outra origem (VITE_API_URL); nas outras rotas o cookie não vale.
  const requestInit: RequestInit | undefined = isAuthRoute
    ? { ...init, credentials: 'include' }
    : init;

  return fetch(`${BACKEND_BASE_PATH}${path}`, withAccessToken(requestInit));
}

function withAccessToken(init?: RequestInit): RequestInit | undefined {
  if (!accessToken) return init;

  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  return { ...init, headers };
}

export async function requestBackend(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  let response = await sendRequest(path, init);

  // Access token vencido: renova pelo cookie e repete a chamada uma vez. Sem
  // sessão, a moldura volta para o login. Login e logout não passam por aqui:
  // o 401 deles é senha errada ou sessão que já acabou.
  if (
    response.status === HTTP_STATUS.UNAUTHORIZED &&
    !path.startsWith(AUTH_PATH_PREFIX)
  ) {
    const session = await refreshAccessToken();
    if (session) {
      response = await sendRequest(path, init);
    } else {
      sessionExpiredListeners.forEach((listener) => listener());
    }
  }

  if (!response.ok) {
    throw new BackendRequestError(
      response.status,
      path,
      await readErrorDetail(response),
    );
  }

  return response;
}
