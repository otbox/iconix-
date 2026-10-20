import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BACKEND_BASE_PATH,
  clearAccessToken,
  onSessionExpired,
  requestBackend,
  setAccessToken,
} from './backendApi.js';
import { login, logout, refreshSession } from './sessionApi.js';

const SERGIO = { name: 'Sergio', role: 'Administrador' };

function sessionResponse(accessToken: string) {
  return Response.json({ accessToken, user: SERGIO });
}

function unauthorized() {
  return Response.json(
    { statusCode: 401, message: 'Sessão expirada. Faça login de novo.' },
    { status: 401 },
  );
}

function authorizationOf(init?: RequestInit): string | null {
  return new Headers(init?.headers).get('Authorization');
}

function requestedPaths(fetchSpy: { mock: { calls: unknown[][] } }) {
  return fetchSpy.mock.calls.map(([url]) =>
    String(url).slice(BACKEND_BASE_PATH.length),
  );
}

beforeEach(() => {
  clearAccessToken();
});

describe('login', () => {
  it('manda e-mail e senha, guarda o access token e o usa nas chamadas seguintes', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) =>
        String(input).endsWith('/api/v1/auth/login')
          ? sessionResponse('at-1')
          : Response.json([]),
      );

    await expect(login('sergio@lojaes.com.br', 'abc')).resolves.toEqual(SERGIO);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${BACKEND_BASE_PATH}/api/v1/auth/login`);
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('include');
    expect(JSON.parse(String(init?.body))).toEqual({
      email: 'sergio@lojaes.com.br',
      password: 'abc',
    });

    await requestBackend('/api/v1/products');
    expect(authorizationOf(fetchSpy.mock.calls[1][1])).toBe('Bearer at-1');
  });

  it('com a senha errada repassa o 401, sem tentar o refresh', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => unauthorized());

    await expect(login('sergio@lojaes.com.br', 'x')).rejects.toMatchObject({
      status: 401,
    });
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  it('sem login, as chamadas não levam Authorization nem cookie', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => Response.json([]));

    await requestBackend('/api/v1/products');

    expect(fetchSpy.mock.calls[0][1]).toBeUndefined();
  });
});

describe('access token vencido', () => {
  it('renova pelo cookie e repete a chamada uma vez', async () => {
    setAccessToken('at-old');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        if (String(input).endsWith('/api/v1/auth/refresh')) {
          return sessionResponse('at-new');
        }
        return authorizationOf(init) === 'Bearer at-old'
          ? unauthorized()
          : Response.json([{ id: 'p1' }]);
      });

    const response = await requestBackend('/api/v1/products', {
      method: 'POST',
    });

    await expect(response.json()).resolves.toEqual([{ id: 'p1' }]);
    expect(requestedPaths(fetchSpy)).toEqual([
      '/api/v1/products',
      '/api/v1/auth/refresh',
      '/api/v1/products',
    ]);
    expect(fetchSpy.mock.calls[1][1]?.credentials).toBe('include');
    const [, retryInit] = fetchSpy.mock.calls[2];
    expect(retryInit?.method).toBe('POST');
    expect(authorizationOf(retryInit)).toBe('Bearer at-new');
  });

  it('duas chamadas ao mesmo tempo fazem um refresh só', async () => {
    setAccessToken('at-old');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        if (String(input).endsWith('/api/v1/auth/refresh')) {
          return sessionResponse('at-new');
        }
        return authorizationOf(init) === 'Bearer at-old'
          ? unauthorized()
          : Response.json([]);
      });

    await Promise.all([
      requestBackend('/api/v1/products'),
      requestBackend('/api/v1/categories'),
    ]);

    expect(
      requestedPaths(fetchSpy).filter(
        (path) => path === '/api/v1/auth/refresh',
      ),
    ).toHaveLength(1);
  });

  it('sem sessão no refresh, esquece o token, avisa a moldura e repassa o 401', async () => {
    setAccessToken('at-old');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => unauthorized());
    const expired = vi.fn();
    const stopListening = onSessionExpired(expired);

    await expect(requestBackend('/api/v1/products')).rejects.toMatchObject({
      status: 401,
    });
    expect(expired).toHaveBeenCalledOnce();

    fetchSpy.mockImplementation(async () => Response.json([]));
    await requestBackend('/api/v1/products');
    expect(authorizationOf(fetchSpy.mock.lastCall?.[1])).toBeNull();
    stopListening();
  });
});

describe('sessão ao abrir o ERP', () => {
  it('retoma pelo cookie de refresh e devolve o usuário', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) =>
        String(input).endsWith('/api/v1/auth/refresh')
          ? sessionResponse('at-1')
          : Response.json([]),
      );

    await expect(refreshSession()).resolves.toEqual(SERGIO);

    await requestBackend('/api/v1/products');
    expect(authorizationOf(fetchSpy.mock.calls[1][1])).toBe('Bearer at-1');
  });

  it('sem cookie (401) devolve null', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      unauthorized(),
    );

    await expect(refreshSession()).resolves.toBeNull();
  });

  it('com o backend fora do ar, o erro sobe', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );

    await expect(refreshSession()).rejects.toThrow('Failed to fetch');
  });
});

describe('refresh entre abas', () => {
  // Web Locks de mentira (o jsdom não tem): cada pedido da trava espera o
  // anterior terminar, como o navegador faz entre abas.
  function installFakeLocks() {
    let queue: Promise<unknown> = Promise.resolve();
    const request = vi.fn((_name: string, callback: () => Promise<unknown>) => {
      const run = queue.then(() => callback());
      queue = run.catch(() => undefined);
      return run;
    });
    Object.defineProperty(navigator, 'locks', {
      value: { request },
      configurable: true,
    });
    return request;
  }

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'locks');
  });

  it('com outra aba renovando, espera a trava e só então pede o refresh', async () => {
    const request = installFakeLocks();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => sessionResponse('at-1'));
    // A outra aba segura a trava até o refresh dela terminar.
    let releaseOtherTab: () => void = () => {};
    void navigator.locks.request(
      'iconix-erp-refresh',
      () =>
        new Promise<void>((resolve) => {
          releaseOtherTab = resolve;
        }),
    );

    const session = refreshSession();
    await Promise.resolve();
    expect(fetchSpy).not.toHaveBeenCalled();

    releaseOtherTab();
    await expect(session).resolves.toEqual(SERGIO);
    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(request).toHaveBeenLastCalledWith(
      'iconix-erp-refresh',
      expect.any(Function),
    );
  });

  it('sem Web Locks (HTTP fora do localhost), o refresh sai direto', async () => {
    expect(navigator.locks).toBeUndefined();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      sessionResponse('at-1'),
    );

    await expect(refreshSession()).resolves.toEqual(SERGIO);
  });
});

describe('logout', () => {
  it('encerra a sessão no backend e esquece o access token', async () => {
    setAccessToken('at-1');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) =>
        String(input).endsWith('/api/v1/auth/logout')
          ? new Response(null, { status: 204 })
          : Response.json([]),
      );

    await logout();

    expect(requestedPaths(fetchSpy)).toEqual(['/api/v1/auth/logout']);
    expect(fetchSpy.mock.calls[0][1]?.credentials).toBe('include');
    await requestBackend('/api/v1/products');
    expect(authorizationOf(fetchSpy.mock.lastCall?.[1])).toBeNull();
  });

  it('com o backend fora do ar, esquece o access token mesmo assim', async () => {
    setAccessToken('at-1');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockImplementation(async () => Response.json([]));

    await expect(logout()).rejects.toThrow('Failed to fetch');

    await requestBackend('/api/v1/products');
    expect(authorizationOf(fetchSpy.mock.lastCall?.[1])).toBeNull();
  });
});
