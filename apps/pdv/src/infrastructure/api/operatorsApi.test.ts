import { describe, expect, it, vi } from 'vitest';
import {
  listOperators,
  OperatorsUnavailableError,
  readSelectedOperator,
  saveSelectedOperator,
} from './operatorsApi.js';

const SERGIO = { id: '5a1f0c3e-0000-4000-8000-000000000001', name: 'Sergio' };

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const offline = vi.fn(async () => {
  throw new TypeError('Failed to fetch');
});

describe('listOperators', () => {
  it('lê o GET /api/v1/operators e guarda a lista no terminal', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([{ ...SERGIO, active: true, createdAt: '2026-11-01' }]),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listOperators()).resolves.toEqual({
      operators: [SERGIO],
      fromCache: false,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/backend/api/v1/operators',
      expect.anything(),
    );
    expect(JSON.parse(window.localStorage.getItem('pdv.operators')!)).toEqual([
      SERGIO,
    ]);
  });

  it('sem o backend, devolve a lista guardada', async () => {
    window.localStorage.setItem('pdv.operators', JSON.stringify([SERGIO]));
    vi.stubGlobal('fetch', offline);

    await expect(listOperators()).resolves.toEqual({
      operators: [SERGIO],
      fromCache: true,
    });
  });

  it('sem o backend e sem lista guardada, avisa', async () => {
    vi.stubGlobal('fetch', offline);

    await expect(listOperators()).rejects.toBeInstanceOf(
      OperatorsUnavailableError,
    );
  });
});

describe('operador escolhido', () => {
  it('fica lembrado no terminal; valor inválido vale como nenhum', () => {
    expect(readSelectedOperator()).toBeNull();

    saveSelectedOperator(SERGIO);
    expect(readSelectedOperator()).toEqual(SERGIO);

    window.localStorage.setItem('pdv.operator', '{"name":""}');
    expect(readSelectedOperator()).toBeNull();
  });
});
