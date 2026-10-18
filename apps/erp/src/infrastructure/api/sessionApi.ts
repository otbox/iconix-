import type { AuthSession, User } from '../../domain/session/session.types.js';
import {
  AUTH_PATHS,
  clearAccessToken,
  refreshAccessToken,
  requestBackend,
  setAccessToken,
} from './backendApi.js';

// Login do ERP. O backend devolve um access token de 15 minutos e grava o
// refresh token num cookie httpOnly. O backendApi.ts guarda o access token,
// manda-o em toda chamada e o renova sozinho quando ele vence.
//
// Contrato:
// - POST /api/v1/auth/login { email, password } → { accessToken, user }
// - POST /api/v1/auth/refresh (cookie) → { accessToken, user }, ou 401
// - POST /api/v1/auth/logout (cookie) → 204
// - GET /api/v1/me (Bearer) → { name, role }

export async function login(email: string, password: string): Promise<User> {
  const response = await requestBackend(AUTH_PATHS.login, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const session = (await response.json()) as AuthSession;
  setAccessToken(session.accessToken);
  return session.user;
}

/** Retoma a sessão pelo cookie ao abrir o ERP; null quando não há sessão. */
export async function refreshSession(): Promise<User | null> {
  const session = await refreshAccessToken();
  return session?.user ?? null;
}

// Mesmo com o backend fora do ar, o ERP esquece o access token: quem clicou
// em "Sair" não pode continuar dentro.
export async function logout(): Promise<void> {
  try {
    await requestBackend(AUTH_PATHS.logout, { method: 'POST' });
  } finally {
    clearAccessToken();
  }
}
