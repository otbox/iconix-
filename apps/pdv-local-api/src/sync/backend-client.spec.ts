import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Sale } from '../sales/sale.entity.js';
import { BackendClient, toBackendSaleBody } from './backend-client.js';

function localSale(overrides: Partial<Sale> = {}): Sale {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    number: 'OFF-0001',
    items: [
      {
        productId: '11111111-1111-4111-8111-111111111111',
        name: 'Cabo USB-C',
        quantity: 2,
        unitPrice: 1500,
      },
    ],
    subtotal: 3000,
    discount: 0,
    total: 3000,
    paymentMethod: 'cash',
    receivedAmount: 5000,
    changeAmount: 2000,
    operatorId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    operatorName: 'Sergio',
    soldAt: new Date('2026-11-18T13:00:00.000Z'),
    synced: false,
    syncedAt: null,
    lastSyncError: null,
    localOnly: false,
    createdAt: new Date('2026-11-18T13:00:01.000Z'),
    ...overrides,
  };
}

function mockFetch(response: Response | Error) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () =>
      response instanceof Error ? Promise.reject(response) : response,
    );
}

describe('toBackendSaleBody', () => {
  it('manda só os campos que o POST /api/v1/sales aceita', () => {
    expect(toBackendSaleBody(localSale())).toEqual({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      items: [
        {
          productId: '11111111-1111-4111-8111-111111111111',
          quantity: 2,
          unitPrice: 1500,
        },
      ],
      paymentMethod: 'cash',
      receivedAmount: 5000,
      soldAt: '2026-11-18T13:00:00.000Z',
      operatorId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    });
  });

  it('no cartão, sem operador, com desconto: sem recebido e sem operatorId', () => {
    expect(
      toBackendSaleBody(
        localSale({
          paymentMethod: 'card',
          receivedAmount: null,
          discount: 100,
          operatorId: null,
        }),
      ),
    ).toEqual(
      expect.not.objectContaining({ receivedAmount: expect.anything() }),
    );
    expect(
      toBackendSaleBody(localSale({ discount: 100, operatorId: null })),
    ).toMatchObject({ discount: 100 });
    expect(
      toBackendSaleBody(localSale({ operatorId: null })),
    ).not.toHaveProperty('operatorId');
  });
});

describe('BackendClient.sendSale', () => {
  const client = new BackendClient();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('2xx: enviada, com os avisos de estoque', async () => {
    const warning = {
      productId: '11111111-1111-4111-8111-111111111111',
      name: 'Cabo USB-C',
      stockQuantity: -1,
    };
    mockFetch(Response.json({ stockWarnings: [warning] }, { status: 201 }));

    await expect(client.sendSale(localSale(), 1000)).resolves.toEqual({
      status: 'sent',
      stockWarnings: [warning],
    });
  });

  it('4xx: recusada, com o motivo do backend', async () => {
    mockFetch(
      Response.json({ message: 'Produto não encontrado: 1.' }, { status: 404 }),
    );

    await expect(client.sendSale(localSale(), 1000)).resolves.toEqual({
      status: 'refused',
      reason: 'Produto não encontrado: 1.',
    });
  });

  it.each([500, 408, 429])(
    '%i: não enviada, tenta de novo depois',
    async (status) => {
      mockFetch(new Response(null, { status }));

      await expect(client.sendSale(localSale(), 1000)).resolves.toEqual({
        status: 'notSent',
      });
    },
  );

  it('sem resposta: não enviada', async () => {
    mockFetch(new TypeError('fetch failed'));

    await expect(client.sendSale(localSale(), 1000)).resolves.toEqual({
      status: 'notSent',
    });
  });
});
