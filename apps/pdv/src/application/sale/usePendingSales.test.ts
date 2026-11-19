import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PENDING_REFRESH_MS, usePendingSales } from './usePendingSales.js';

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

type PendingSale = { id: string; synced: boolean };

/**
 * API local de mentira: `pending` são as vendas que ela ainda não mandou ao
 * sistema central; `online` liga e desliga o serviço.
 */
function mockLocalApi(pending: PendingSale[]) {
  const api = { online: true, received: [] as string[] };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (!api.online) throw new TypeError('Failed to fetch');
      if (url.endsWith('/sales') && init?.method === 'POST') {
        const body = JSON.parse(init.body as string) as { id: string };
        api.received.push(body.id);
        pending.push({ id: body.id, synced: false });
        return jsonResponse({ ...body, synced: false }, 201);
      }
      if (url.endsWith('/sales?synced=false')) {
        return jsonResponse(pending.filter((sale) => !sale.synced));
      }
      return jsonResponse({ message: 'Not Found' }, 404);
    }),
  );
  return api;
}

describe('usePendingSales', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('backend volta: o "N pendente" volta a zero sozinho quando a fila da API local envia', async () => {
    const pending = [{ id: 'a', synced: false }];
    mockLocalApi(pending);
    const { result } = renderHook(() => usePendingSales());
    await waitFor(() => expect(result.current.count).toBe(1));

    // A fila da API local mandou a venda ao sistema central.
    pending[0].synced = true;
    await act(() => vi.advanceTimersByTimeAsync(PENDING_REFRESH_MS));

    await waitFor(() => expect(result.current.count).toBe(0));
  });

  it('API local volta: a venda guardada no navegador vai para ela sozinha, com o mesmo id', async () => {
    window.localStorage.setItem(
      'pdv.unsentSales',
      JSON.stringify([
        {
          id: 'venda-1',
          number: 'OFF-0001',
          items: [{ productId: 'p', quantity: 1, unitPrice: 100 }],
          paymentMethod: 'pix',
          soldAt: '2026-11-18T12:00:00.000Z',
        },
      ]),
    );
    const api = mockLocalApi([]);
    api.online = false;
    const { result } = renderHook(() => usePendingSales());
    await waitFor(() => expect(result.current.localApiAvailable).toBe(false));
    expect(result.current.count).toBe(1);

    api.online = true;
    await act(() => vi.advanceTimersByTimeAsync(PENDING_REFRESH_MS));

    await waitFor(() => expect(result.current.localApiAvailable).toBe(true));
    expect(api.received).toEqual(['venda-1']);
    expect(result.current.count).toBe(1);
    expect(JSON.parse(window.localStorage.getItem('pdv.unsentSales')!)).toEqual(
      [],
    );
  });
});
