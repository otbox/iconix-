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
  type: 'purchase',
  quantity: 56,
  date: TODAY,
  supplierName: 'Distrib. Elétrica',
  invoiceNumber: '004812',
  unitCost: 820,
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

  it('produto fora do Figma recebe sempre o estoque padrão', async () => {
    backendWithoutStock([CANETA]);

    const first = await fetchStockItems();
    const again = await fetchStockItems();

    expect(first).toEqual([{ productId: CANETA.id, ...DEFAULT_STOCK }]);
    expect(again).toEqual(first);
  });

  it('a entrada de 56 un. na Pilha AA continua em 60 un. depois de recarregar', async () => {
    backendWithoutStock();

    const updated = await registerStockMovement(PILHA_ENTRY);
    expect(updated.currentStock).toBe(60);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      expect.objectContaining({ productId: 'pilha', quantity: 56 }),
    ]);

    // Recarregar a página é um módulo novo, sem as movimentações que só
    // ficaram na memória: os 60 un. têm de vir do localStorage.
    vi.resetModules();
    const reloaded = await import('./stockApi.js');
    const [pilha] = await reloaded.fetchStockItems();
    expect(pilha.currentStock).toBe(60);
    expect(pilha.lastEntry).toEqual({
      date: new Date(`${TODAY}T15:00:00`).toISOString(),
      supplierName: 'Distrib. Elétrica',
      invoiceNumber: '004812',
    });
    expect(getStockSituation(pilha)).toBe('normal');
  });

  it('a compra registrada continua como última entrada no dia seguinte', async () => {
    backendWithoutStock([CAFE]);
    vi.setSystemTime(new Date(`${YESTERDAY}T15:00:00`));
    const cafeEntry: StockMovementInput = {
      productId: 'cafe',
      type: 'purchase',
      quantity: 15,
      date: YESTERDAY,
      supplierName: 'Torrefação',
      invoiceNumber: '4500',
    };
    const purchase = {
      date: new Date(`${YESTERDAY}T15:00:00`).toISOString(),
      supplierName: 'Torrefação',
      invoiceNumber: '4500',
    };

    const updated = await registerStockMovement(cafeEntry);
    expect(updated.lastEntry).toEqual(purchase);

    // No dia seguinte, o "Hoje, 07:45" do exemplo seria mais novo que ela.
    vi.setSystemTime(new Date(`${TODAY}T09:00:00`));
    const [cafe] = await fetchStockItems();
    expect(cafe.currentStock).toBe(60);
    expect(cafe.lastEntry).toEqual(purchase);
  });

  it('a compra com data passada também tira a última entrada do exemplo', async () => {
    backendWithoutStock([CAFE]);

    const updated = await registerStockMovement({
      productId: 'cafe',
      type: 'purchase',
      quantity: 5,
      date: YESTERDAY,
      supplierName: 'Torrefação',
    });
    const [cafe] = await fetchStockItems();

    expect(cafe.lastEntry).toEqual({
      date: `${YESTERDAY}T12:00:00`,
      supplierName: 'Torrefação',
      invoiceNumber: null,
    });
    // A resposta do registro já é a mesma da próxima carga.
    expect(updated).toEqual(cafe);
  });

  it('o inventário registrado continua como última contagem no dia seguinte', async () => {
    backendWithoutStock();
    vi.setSystemTime(new Date(`${YESTERDAY}T15:00:00`));
    await registerStockMovement({
      productId: 'pilha',
      type: 'inventory',
      quantity: 10,
      date: YESTERDAY,
    });

    // No dia seguinte, o "Hoje, 08:30" do exemplo seria mais novo que ele.
    vi.setSystemTime(new Date(`${TODAY}T09:00:00`));
    const summary = await fetchStockSummary(await fetchStockItems());

    expect(summary.lastCountAt).toBe(
      new Date(`${YESTERDAY}T15:00:00`).toISOString(),
    );
  });

  it('refaz ajuste e inventário na ordem em que foram registrados', async () => {
    backendWithoutStock();

    await registerStockMovement({
      productId: 'pilha',
      type: 'adjustment',
      quantity: 1,
      date: TODAY,
      reason: 'Embalagem rasgada',
    });
    vi.setSystemTime(new Date(`${TODAY}T15:01:00`));
    await registerStockMovement({
      productId: 'pilha',
      type: 'inventory',
      quantity: 10,
      date: TODAY,
    });

    const [pilha] = await fetchStockItems();
    expect(pilha.currentStock).toBe(10);
    // Só a compra muda a última entrada.
    expect(pilha.lastEntry?.invoiceNumber).toBe('4110');
    await expect(fetchStockMovements()).resolves.toMatchObject([
      { type: 'adjustment', previousStock: 4, resultingStock: 3 },
      { type: 'inventory', previousStock: 3, resultingStock: 10 },
    ]);
  });

  it('recusa com 400 o ajuste maior que o estoque, sem guardar nada', async () => {
    backendWithoutStock();

    await expect(
      registerStockMovement({
        productId: 'pilha',
        type: 'adjustment',
        quantity: 5,
        date: TODAY,
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recusa com 404 a movimentação de um produto que não existe', async () => {
    backendWithoutStock();

    await expect(
      registerStockMovement({ ...PILHA_ENTRY, productId: 'excluido' }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('ignora o que foi guardado estragado no navegador', async () => {
    localStorage.setItem(STORAGE_KEY, '{quebrado');
    backendWithoutStock();

    const [pilha] = await fetchStockItems();

    expect(pilha.currentStock).toBe(4);
  });

  it('sem as rotas, não inventa fornecedores nem locais (#258)', async () => {
    backendWithoutStock();

    await expect(fetchSuppliers()).resolves.toEqual([]);
    await expect(fetchStockLocations()).resolves.toEqual([]);
  });

  it('a compra sem fornecedor fica com a última entrada sem fornecedor', async () => {
    backendWithoutStock([CANETA]);

    const updated = await registerStockMovement({
      productId: CANETA.id,
      type: 'purchase',
      quantity: 5,
      date: TODAY,
      invoiceNumber: '777',
    });

    expect(updated.lastEntry).toMatchObject({
      supplierName: null,
      invoiceNumber: '777',
    });
  });

  it('conta os críticos na lista e soma as entradas de hoje às do Figma', async () => {
    backendWithoutStock();

    const before = await fetchStockSummary(await fetchStockItems());
    expect(before).toEqual({
      critical: 1,
      todayEntries: { units: 84, invoiceNumbers: ['4412', '4409'] },
      inventoryAccuracy: 98.4,
      lastCountAt: `${TODAY}T08:30:00`,
      lastInventoryAt: '2026-10-02T18:00:00',
    });

    await registerStockMovement(PILHA_ENTRY);
    const after = await fetchStockSummary(await fetchStockItems());
    expect(after.critical).toBe(0);
    expect(after.todayEntries).toEqual({
      units: 140,
      invoiceNumbers: ['4412', '4409', '004812'],
    });
  });

  it('a falta de conexão continua sendo erro', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );

    await expect(fetchStockItems()).rejects.toBeInstanceOf(TypeError);
    await expect(registerStockMovement(PILHA_ENTRY)).rejects.toBeInstanceOf(
      TypeError,
    );
  });

  it('os outros erros do backend continuam sendo erro', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ message: 'erro' }, { status: 500 }),
    );

    await expect(fetchStockOverview()).rejects.toBeInstanceOf(
      BackendRequestError,
    );
  });
});

describe('com o módulo de estoque no backend', () => {
  const REAL_PILHA = {
    productId: 'pilha',
    currentStock: 33,
    minStock: 12,
    idealStock: 48,
    unit: 'un',
    locationId: 'balcao',
    location: 'Balcão',
    sublocation: null,
    lastEntry: null,
  };

  it('usa o GET /api/v1/stock e ignora os exemplos e o navegador', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        {
          ...PILHA_ENTRY,
          id: 'antiga',
          createdAt: '2026-10-04T10:00:00.000Z',
          previousStock: 4,
          resultingStock: 60,
        },
      ]),
    );
    const fetchSpy = fakeBackend({
      'GET /api/v1/stock': () => Response.json([REAL_PILHA]),
      'GET /api/v1/products': () => Response.json([PILHA]),
    });

    await expect(fetchStockItems()).resolves.toEqual([REAL_PILHA]);
    expect(requestedPaths(fetchSpy)).toEqual(['/api/v1/stock']);
  });

  it('registra pelo POST em JSON e não guarda nada no navegador', async () => {
    const fetchSpy = fakeBackend({
      'POST /api/v1/stock/movements': () =>
        Response.json({ ...REAL_PILHA, currentStock: 89 }, { status: 201 }),
    });

    await expect(registerStockMovement(PILHA_ENTRY)).resolves.toMatchObject({
      currentStock: 89,
    });

    const [, init] = fetchSpy.mock.calls[0];
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(init?.body as string)).toEqual(PILHA_ENTRY);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('o 404 de produto não encontrado no POST continua sendo erro', async () => {
    fakeBackend({
      'GET /api/v1/products': () => Response.json([PILHA]),
      'POST /api/v1/stock/movements': () =>
        Response.json(
          { statusCode: 404, message: 'Produto não encontrado' },
          { status: 404 },
        ),
    });

    await expect(registerStockMovement(PILHA_ENTRY)).rejects.toMatchObject({
      status: 404,
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('usa os indicadores, os fornecedores e os locais do backend', async () => {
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
