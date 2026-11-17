import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  StockItem,
  StockMovementInput,
} from '../../domain/stock/stock.types.js';
import {
  BACKEND_BASE_PATH,
  BackendRequestError,
  HTTP_STATUS,
} from './backendApi.js';
import {
  fetchStockItems,
  fetchStockOverview,
  registerStockMovement,
  updateStockMinimum,
} from './stockApi.js';

const PILHA_ITEM: StockItem = {
  productId: 'pilha',
  currentStock: 4,
  minStock: 20,
  idealStock: 60,
  unit: 'un',
  locationId: 'Corredor A-02',
  location: 'Corredor A-02',
  sublocation: 'Gaveta 01 (Balcão)',
  lastEntry: null,
};

// Backend falso: responde pelo método e pelo caminho; rota sem resposta
// configurada devolve 404, como o NestJS faz.
function fakeBackend(routes: Record<string, () => Response>) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      const route = routes[`${method} ${path}`];
      if (route) return route();
      return Response.json(
        {
          statusCode: 404,
          message: `Cannot ${method} ${path}`,
          error: 'Not Found',
        },
        { status: 404 },
      );
    });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('stockApi', () => {
  it('lê o estoque do backend em GET /api/v1/stock', async () => {
    fakeBackend({ 'GET /api/v1/stock': () => Response.json([PILHA_ITEM]) });

    await expect(fetchStockItems()).resolves.toEqual([PILHA_ITEM]);
  });

  it('carrega estoque, locais e indicadores de uma vez', async () => {
    const summary = {
      critical: 1,
      todayEntries: { units: 0, invoiceNumbers: [] },
      inventoryAccuracy: null,
      lastCountAt: null,
      lastInventoryAt: null,
    };
    fakeBackend({
      'GET /api/v1/stock': () => Response.json([PILHA_ITEM]),
      'GET /api/v1/stock/locations': () =>
        Response.json([{ id: 'balcao', name: 'Balcão' }]),
      'GET /api/v1/stock/summary': () => Response.json(summary),
    });

    await expect(fetchStockOverview()).resolves.toEqual({
      items: [PILHA_ITEM],
      locations: [{ id: 'balcao', name: 'Balcão' }],
      summary,
    });
  });

  it('envia a movimentação em JSON e devolve o estoque atualizado', async () => {
    const input: StockMovementInput = {
      productId: 'pilha',
      type: 'purchase',
      quantity: 56,
      date: '2026-10-05',
      supplierName: 'Distrib. Elétrica',
      invoiceNumber: '004812',
    };
    const updated = { ...PILHA_ITEM, currentStock: 60 };
    const fetchSpy = fakeBackend({
      'POST /api/v1/stock/movements': () =>
        Response.json(updated, { status: 201 }),
    });

    await expect(registerStockMovement(input)).resolves.toEqual(updated);
    const [, init] = fetchSpy.mock.calls[0];
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(input);
  });

  it('grava o mínimo em PATCH /api/v1/stock/:productId', async () => {
    const fetchSpy = fakeBackend({
      'PATCH /api/v1/stock/pilha': () =>
        Response.json({ ...PILHA_ITEM, minStock: 25 }),
    });

    await expect(updateStockMinimum('pilha', 25)).resolves.toMatchObject({
      minStock: 25,
    });
    const [, init] = fetchSpy.mock.calls[0];
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(String(init?.body))).toEqual({ minStock: 25 });
  });

  it('erro do backend continua sendo erro, sem dado provisório', async () => {
    fakeBackend({
      'POST /api/v1/stock/movements': () =>
        Response.json(
          { statusCode: 404, message: 'Produto não encontrado.' },
          { status: 404 },
        ),
    });

    const error = await registerStockMovement({
      productId: 'sumido',
      type: 'purchase',
      quantity: 1,
      date: '2026-10-05',
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(BackendRequestError);
    expect((error as BackendRequestError).status).toBe(HTTP_STATUS.NOT_FOUND);
  });
});
