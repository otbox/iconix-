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

// id de produto do backend (UUID); os de exemplo são "example-…".
const PILHA_ID = '8d0c3f5e-6a1b-4c2d-9e3f-0a1b2c3d4e5f';

function pendingSale(number: string, id: string, productId = PILHA_ID) {
  const body: BackendSaleBody = {
    id,
    items: [{ productId, quantity: 1, unitPrice: 1590 }],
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
              { productId: PILHA_ID, name: 'Pilha AA', stockQuantity: -1 },
            ],
          })
        : jsonResponse({ message: 'Produto não encontrado: p-9.' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const summary = await resendPendingSales();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('/backend/api/v1/sales');
    expect(summary).toEqual({
      sent: 1,
      notSent: 0,
      refused: [{ number: 'OFF-0002', reason: 'Produto não encontrado: p-9.' }],
      withExampleProducts: [],
      stockWarnings: [
        { productId: PILHA_ID, name: 'Pilha AA', stockQuantity: -1 },
      ],
    });
    expect(readPendingSales()).toEqual([pendingSale('OFF-0002', 'id-2')]);
  });

  it('tira da lista a venda com produto de exemplo sem mandar, e o 400 vira motivo em português', async () => {
    queuePendingSale(pendingSale('OFF-0001', 'id-1', 'example-el-012'));
    queuePendingSale(pendingSale('OFF-0002', 'id-2'));
    const fetchMock = vi.fn(async () =>
      jsonResponse({ message: ['discount must not be less than 0'] }, 400),
    );
    vi.stubGlobal('fetch', fetchMock);

    const summary = await resendPendingSales();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(summary).toMatchObject({
      withExampleProducts: ['OFF-0001'],
      refused: [
        {
          number: 'OFF-0002',
          reason: 'o sistema central não aceitou os dados da venda',
        },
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
