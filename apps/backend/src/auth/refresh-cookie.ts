import type { CookieOptions, Request, Response } from 'express';
import {
  REFRESH_COOKIE_NAME,
  DEFAULT_REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants.js';

export interface RefreshCookieConfig {
  secure: boolean;
  path: string;
}

// Lê REFRESH_COOKIE_PATH. Vazio ou ausente usa o padrão. O Path do cookie
// precisa casar com a URL que o navegador chama (incluindo o prefixo do proxy,
// se houver), senão ele nunca devolve o cookie e o refresh responde 401.
export function resolveRefreshCookiePath(configured?: string): string {
  const path = configured?.trim().replace(/\/+$/, '');
  if (!path) return DEFAULT_REFRESH_COOKIE_PATH;
  if (!path.startsWith('/')) {
    throw new Error(
      `REFRESH_COOKIE_PATH deve começar com "/" (recebido: "${configured}").`,
    );
  }
  return path;
}

// SameSite=Strict: outro site não consegue disparar o refresh com o cookie
// da pessoa. Por isso o ERP precisa falar com o backend pela mesma origem
// (o proxy /backend do Vite em dev, o proxy reverso em produção).
// O logout apaga com as mesmas opções da gravação: o navegador só remove o
// cookie quando o Path bate.
function buildCookieOptions({
  secure,
  path,
}: RefreshCookieConfig): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure,
    path,
  };
}

export function setRefreshCookie(
  response: Response,
  refreshToken: string,
  config: RefreshCookieConfig,
): void {
  response.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...buildCookieOptions(config),
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
}

export function clearRefreshCookie(
  response: Response,
  config: RefreshCookieConfig,
): void {
  response.clearCookie(REFRESH_COOKIE_NAME, buildCookieOptions(config));
}

export function readRefreshCookie(request: Request): string | undefined {
  const cookies = request.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[REFRESH_COOKIE_NAME];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
