import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_REFRESH_COOKIE_PATH } from './auth.constants.js';
import {
  clearRefreshCookie,
  readRefreshCookie,
  resolveRefreshCookiePath,
  setRefreshCookie,
} from './refresh-cookie.js';

const DEPLOY_PATH = '/backend/api/v1/auth';

function fakeResponse() {
  const cookie = vi.fn();
  const clearCookie = vi.fn();
  return {
    response: { cookie, clearCookie } as unknown as Response,
    cookie,
    clearCookie,
  };
}

describe('resolveRefreshCookiePath', () => {
  it('usa /api/v1/auth quando nada é configurado (ambiente local)', () => {
    expect(resolveRefreshCookiePath(undefined)).toBe(
      DEFAULT_REFRESH_COOKIE_PATH,
    );
    expect(resolveRefreshCookiePath('')).toBe('/api/v1/auth');
    expect(resolveRefreshCookiePath('   ')).toBe('/api/v1/auth');
  });

  it('usa o caminho configurado (deploy atrás do proxy /backend)', () => {
    expect(resolveRefreshCookiePath(DEPLOY_PATH)).toBe(DEPLOY_PATH);
  });

  it('ignora espaços e barras no fim', () => {
    expect(resolveRefreshCookiePath(` ${DEPLOY_PATH}/ `)).toBe(DEPLOY_PATH);
  });

  it('recusa caminho que não começa com "/"', () => {
    expect(() => resolveRefreshCookiePath('backend/api/v1/auth')).toThrow(
      /REFRESH_COOKIE_PATH/,
    );
  });
});

describe('cookie de refresh', () => {
  it.each([
    ['local', '/api/v1/auth'],
    ['deploy', DEPLOY_PATH],
  ])('grava com o Path do ambiente (%s)', (_name, path) => {
    const { response, cookie } = fakeResponse();

    setRefreshCookie(response, 'token', { secure: true, path });

    expect(cookie).toHaveBeenCalledWith(
      'iconix_refresh',
      'token',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'strict',
        secure: true,
        path,
      }),
    );
  });

  it.each([
    ['local', '/api/v1/auth'],
    ['deploy', DEPLOY_PATH],
  ])('apaga com o mesmo Path da gravação (%s)', (_name, path) => {
    const { response, clearCookie } = fakeResponse();

    clearRefreshCookie(response, { secure: false, path });

    expect(clearCookie).toHaveBeenCalledWith(
      'iconix_refresh',
      expect.objectContaining({ path }),
    );
  });

  it('lê o refresh token do cookie da requisição', () => {
    const request = {
      cookies: { iconix_refresh: 'abc' },
    } as unknown as Request;
    expect(readRefreshCookie(request)).toBe('abc');
    expect(
      readRefreshCookie({ cookies: {} } as unknown as Request),
    ).toBeUndefined();
  });
});
