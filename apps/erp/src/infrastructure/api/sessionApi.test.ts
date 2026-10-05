import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from './backendApi.js';
import {
  fetchWorkSession,
  readSelectedStoreId,
  saveSelectedStoreId,
} from './sessionApi.js';

// Resposta do NestJS para uma rota que ainda não existe.
function missingRoute(url: string) {
  return Response.json(
    { statusCode: 404, message: `Cannot GET ${url}`, error: 'Not Found' },
    { status: 404 },
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe('sessão de trabalho com as rotas do backend', () => {
  it('junta operador, lojas e caixa das três rotas', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/api/v1/me')) {
          return Response.json({ name: 'Ana', registration: '1234' });
        }
        if (url.endsWith('/api/v1/stores')) {
          return Response.json([{ id: 's1', name: 'Loja Norte' }]);
        }
        return Response.json({
          terminal: '02',
          shift: '03',
          status: 'closed',
          pendingSales: 0,
        });
      });

    await expect(fetchWorkSession()).resolves.toEqual({
      operator: { name: 'Ana', registration: '1234' },
      stores: [{ id: 's1', name: 'Loja Norte' }],
      cashSession: {
        terminal: '02',
        shift: '03',
        status: 'closed',
        pendingSales: 0,
      },
    });
    expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual([
      `${BACKEND_BASE_PATH}/api/v1/me`,
      `${BACKEND_BASE_PATH}/api/v1/stores`,
      `${BACKEND_BASE_PATH}/api/v1/cash-sessions/current`,
    ]);
  });

  it('repassa os outros erros do backend', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ message: 'erro' }, { status: 500 }),
    );

    await expect(fetchWorkSession()).rejects.toMatchObject({ status: 500 });
  });
});

describe('sessão provisória, enquanto as rotas respondem 404', () => {
  it('usa os valores do Figma', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
      missingRoute(String(input)),
    );

    const session = await fetchWorkSession();

    expect(session.operator).toEqual({ name: 'Carlos', registration: '4409' });
    expect(session.stores[0].name).toBe('Loja Principal - Centro');
    expect(session.cashSession).toEqual({
      terminal: '01',
      shift: '01',
      status: 'open',
      pendingSales: 1,
    });
  });

  it('usa o provisório só na rota que falta', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      return url.endsWith('/api/v1/me')
        ? Response.json({ name: 'Ana', registration: '1234' })
        : missingRoute(url);
    });

    const session = await fetchWorkSession();

    expect(session.operator.name).toBe('Ana');
    expect(session.stores[0].name).toBe('Loja Principal - Centro');
  });
});

describe('loja escolhida no topo', () => {
  it('fica guardada no navegador', () => {
    expect(readSelectedStoreId()).toBeNull();

    saveSelectedStoreId('loja-vila-velha');

    expect(readSelectedStoreId()).toBe('loja-vila-velha');
  });

  it('não quebra sem armazenamento', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });

    expect(() => saveSelectedStoreId('loja-centro')).not.toThrow();
    expect(readSelectedStoreId()).toBeNull();
  });
});
