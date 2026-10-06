import { describe, expect, it, vi } from 'vitest';
import {
  queuePendingSale,
  readPendingSales,
  resendPendingSales,
  type BackendSaleBody,
} from './backendSalesApi.js';

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function pendingSale(number: string, id: string) {
  const body: BackendSaleBody = {
    id,
    items: [{ productId: 'p-1', quantity: 1, unitPrice: 1590 }],
    paymentMethod: 'cash',
    receivedAmount: 1590,
  };
  return { number, body };
}

describe('resendPendingSales', () => {
  it('tira as aceitas da lista e mantém as recusadas, com o motivo', async () => {
    queuePendingSale(pendingSale('OFF-0001', 'id-1'));
    queuePendingSale(pendingSale('OFF-0002', 'id-2'));
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const { id } = JSON.parse(init!.body as string);
      // O backend é idempotente: o reenvio de uma venda que já chegou dá 200.
      return id === 'id-1'
        ? jsonResponse({
            id,
            stockWarnings: [
              { productId: 'p-1', name: 'Pilha AA', stockQuantity: -1 },
            ],
          })
        : jsonResponse({ message: 'Produto p-1 não encontrado' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const summary = await resendPendingSales();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('/backend/api/v1/sales');
    expect(summary).toEqual({
      sent: 1,
      notSent: 0,
      refused: [{ number: 'OFF-0002', reason: 'Produto p-1 não encontrado' }],
      stockWarnings: [
        { productId: 'p-1', name: 'Pilha AA', stockQuantity: -1 },
      ],
    });
    expect(readPendingSales()).toEqual([pendingSale('OFF-0002', 'id-2')]);
  });

  it('com o backend fora do ar, para na primeira e mantém todas', async () => {
    queuePendingSale(pendingSale('OFF-0001', 'id-1'));
    queuePendingSale(pendingSale('OFF-0002', 'id-2'));
    const fetchMock = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetchMock);

    const summary = await resendPendingSales();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(summary).toMatchObject({ sent: 0, notSent: 2, refused: [] });
    expect(readPendingSales()).toHaveLength(2);
  });
});
