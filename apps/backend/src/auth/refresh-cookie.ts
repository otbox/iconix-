import type { CookieOptions, Request, Response } from 'express';
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants.js';

// SameSite=Strict: outro site não consegue disparar o refresh com o cookie
// da pessoa. Por isso o ERP precisa falar com o backend pela mesma origem
// (o proxy /backend do Vite em dev, o proxy reverso em produção).
function buildCookieOptions(secure: boolean): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure,
    path: REFRESH_COOKIE_PATH,
  };
}

export function setRefreshCookie(
  response: Response,
  refreshToken: string,
  secure: boolean,
): void {
  response.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...buildCookieOptions(secure),
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
}

export function clearRefreshCookie(response: Response, secure: boolean): void {
  response.clearCookie(REFRESH_COOKIE_NAME, buildCookieOptions(secure));
}

export function readRefreshCookie(request: Request): string | undefined {
  const cookies = request.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[REFRESH_COOKIE_NAME];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
