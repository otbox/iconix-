import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import type { StockMovementInput } from '../../domain/stock/stock.types.js';
import { getStockSituation } from '../../domain/stock/stockRules.js';
import { BACKEND_BASE_PATH, BackendRequestError } from './backendApi.js';
import { DEFAULT_STOCK } from './provisional/defaults.js';
import {
  fetchStockItems,
  fetchStockLocations,
  fetchStockMovements,
  fetchStockOverview,
  fetchStockSummary,
  fetchSuppliers,
  registerStockMovement,
  updateStockMinimum,
} from './stockApi.js';

const STORAGE_KEY = 'iconix.erp.movimentacoesEstoqueProvisorias';
const TODAY = '2026-10-05';
const YESTERDAY = '2026-10-04';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: 'produto',
    name: 'Produto',
    category: 'Outros',
    cashPrice: 1000,
    cardPrice: 1100,
    costPrice: 500,
    description: null,
    imageUrl: 'http://localhost:9000/foto.jpg',
    imageKey: 'foto.jpg',
    isActiveInCatalog: true,
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
    ...overrides,
  };
}

const PILHA = makeProduct({
  id: 'pilha',
  name: 'Pilha AA Alcalina 4un',
  category: 'Eletrônicos',
  cashPrice: 1590,
  cardPrice: 1749,
  costPrice: 820,
});
// Exemplo do Figma com a última entrada "Hoje, 07:45".
const CAFE = makeProduct({
  id: 'cafe',
  name: 'Café Especial Moído 500g',
  category: 'Alimentos',
});
const CANETA = makeProduct({
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  name: 'Caneta Azul',
  category: 'Papelaria',
});

const PILHA_ENTRY: StockMovementInput = {
  productId: 'pilha',
  type: 'purchase',
  quantity: 56,
  date: TODAY,
  supplierId: 'distrib-eletrica',
  invoiceNumber: '004812',
  unitCost: 820,
};

type Route = (init?: RequestInit) => Response;

// Backend falso: só as rotas passadas existem. As outras respondem como o
// NestJS responde a uma rota que ele não tem.
function fakeBackend(routes: Record<string, Route>) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      const route = routes[`${method} ${path}`];
      if (route) return route(init);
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

// Só o cadastro de produtos existe, como no backend de hoje.
function backendWithoutStock(products: Product[] = [PILHA, CANETA]) {
  return fakeBackend({
    'GET /api/v1/products': () => Response.json(products),
  });
}

function requestedPaths(fetchSpy: ReturnType<typeof fakeBackend>): string[] {
  return fetchSpy.mock.calls.map(([input]) =>
    String(input).replace(BACKEND_BASE_PATH, ''),
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T15:00:00`));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('estoque provisório, enquanto o backend não tem a rota', () => {
  it('a Pilha AA recebe 4 un., mínimo 20, ideal 60 e fica CRÍTICO', async () => {
    backendWithoutStock();

    const [pilha] = await fetchStockItems();

    expect(pilha).toMatchObject({
      productId: 'pilha',
      currentStock: 4,
      minStock: 20,
      idealStock: 60,
      unit: 'un',
      location: 'Corredor A-02',
      sublocation: 'Gaveta 01 (Balcão)',
      lastEntry: { supplierName: 'Distrib. Elétrica', invoiceNumber: '4110' },
    });
    expect(getStockSituation(pilha)).toBe('critical');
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
      supplierId: 'torrefacao',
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
      supplierId: 'torrefacao',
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

  it('a quebra tira, o ajuste com sentido "in" soma e a devolução ao fornecedor tira', async () => {
    backendWithoutStock();

    await registerStockMovement({
      productId: 'pilha',
      type: 'breakage',
      quantity: 2,
      date: TODAY,
      unitCost: 820,
      reason: 'Embalagem violada',
    });
    await registerStockMovement({
      productId: 'pilha',
      type: 'adjustment',
      direction: 'in',
      quantity: 5,
      date: TODAY,
    });
    const updated = await registerStockMovement({
      productId: 'pilha',
      type: 'return',
      direction: 'out',
      quantity: 1,
      date: TODAY,
    });

    expect(updated.currentStock).toBe(4 - 2 + 5 - 1);
    await expect(fetchStockMovements()).resolves.toMatchObject([
      { type: 'breakage', previousStock: 4, resultingStock: 2, unitCost: 820 },
      { type: 'adjustment', direction: 'in', resultingStock: 7 },
      { type: 'return', direction: 'out', resultingStock: 6 },
    ]);
    // A devolução ao fornecedor não é entrada do dia.
    const [pilha] = await fetchStockItems();
    const summary = await fetchStockSummary([pilha]);
    expect(summary.todayEntries.units).toBe(84);
  });

  it('recusa com 400 a quebra maior que o estoque, sem guardar nada', async () => {
    backendWithoutStock();

    await expect(
      registerStockMovement({
        productId: 'pilha',
        type: 'breakage',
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

  it('entrega os fornecedores e os locais do Figma', async () => {
    backendWithoutStock();

    const suppliers = await fetchSuppliers();
    const locations = await fetchStockLocations();

    expect(suppliers.map((supplier) => supplier.name)).toContain(
      'Distrib. Elétrica',
    );
    expect(locations.map((location) => location.name)).toContain('Corredores');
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
      critical: 7,
      todayEntries: { units: 12, invoiceNumbers: ['9001'] },
      inventoryAccuracy: 91.2,
      lastCountAt: '2026-10-05T09:00:00Z',
      lastInventoryAt: null,
    };
    fakeBackend({
      'GET /api/v1/stock': () => Response.json([REAL_PILHA]),
      'GET /api/v1/stock/summary': () => Response.json(summary),
      'GET /api/v1/suppliers': () =>
        Response.json([{ id: 'f1', name: 'Atacadão' }]),
      'GET /api/v1/stock/locations': () =>
        Response.json([{ id: 'balcao', name: 'Balcão' }]),
    });

    await expect(fetchStockOverview()).resolves.toEqual({
      items: [REAL_PILHA],
      suppliers: [{ id: 'f1', name: 'Atacadão' }],
      locations: [{ id: 'balcao', name: 'Balcão' }],
      summary,
    });
  });
});

describe('navegador sem armazenamento', () => {
  it('não quebra e a entrada vale até recarregar a página', async () => {
    // Módulo novo: a memória das movimentações não guardadas começa vazia.
    vi.resetModules();
    const api = await import('./stockApi.js');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Bloqueado', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Bloqueado', 'SecurityError');
    });
    backendWithoutStock();

    await expect(api.registerStockMovement(PILHA_ENTRY)).resolves.toMatchObject(
      { currentStock: 60 },
    );
    const [pilha] = await api.fetchStockItems();
    expect(pilha.currentStock).toBe(60);
  });
});

describe('alterar o mínimo (#184)', () => {
  const MINIMUMS_KEY = 'iconix.erp.minimosEstoqueProvisorios';

  describe('provisório, enquanto o PATCH responde 404', () => {
    it('a Pilha AA (4 un., mín. 20) com mínimo 3 sai do crítico e continua assim ao recarregar', async () => {
      backendWithoutStock();

      const updated = await updateStockMinimum('pilha', 3);

      expect(updated).toMatchObject({
        productId: 'pilha',
        currentStock: 4,
        minStock: 3,
        idealStock: 60,
      });
      expect(getStockSituation(updated)).not.toBe('critical');
      const [pilha] = await fetchStockItems();
      expect(pilha.minStock).toBe(3);
      expect(JSON.parse(localStorage.getItem(MINIMUMS_KEY) ?? '')).toEqual({
        pilha: 3,
      });
    });

    it('o produto fora do Figma com mínimo acima do estoque vira crítico, e o resumo conta ele', async () => {
      backendWithoutStock();

      await updateStockMinimum(CANETA.id, DEFAULT_STOCK.currentStock + 1);

      const items = await fetchStockItems();
      const caneta = items.find((item) => item.productId === CANETA.id);
      expect(caneta?.minStock).toBe(DEFAULT_STOCK.currentStock + 1);
      expect(getStockSituation(caneta!)).toBe('critical');
      const summary = await fetchStockSummary(items);
      // Pilha AA (exemplo crítico) e a Caneta.
      expect(summary.critical).toBe(2);
    });

    it('a movimentação registrada depois mantém o mínimo alterado', async () => {
      backendWithoutStock();
      await updateStockMinimum('pilha', 70);

      await expect(registerStockMovement(PILHA_ENTRY)).resolves.toMatchObject({
        currentStock: 60,
        minStock: 70,
      });
    });

    it.each([-1, 2.5, Number.NaN])(
      'recusa com 400 o mínimo %s, sem guardar nada',
      async (minStock) => {
        backendWithoutStock();

        await expect(
          updateStockMinimum('pilha', minStock),
        ).rejects.toMatchObject({ status: 400 });
        expect(localStorage.getItem(MINIMUMS_KEY)).toBeNull();
      },
    );

    it('recusa com 404 o mínimo de um produto que não existe', async () => {
      backendWithoutStock();

      await expect(updateStockMinimum('sumiu', 5)).rejects.toMatchObject({
        status: 404,
      });
      expect(localStorage.getItem(MINIMUMS_KEY)).toBeNull();
    });

    it('ignora o mínimo guardado estragado no navegador', async () => {
      localStorage.setItem(
        MINIMUMS_KEY,
        JSON.stringify({ pilha: -4, [CANETA.id]: 'dez' }),
      );
      backendWithoutStock();

      const [pilha, caneta] = await fetchStockItems();
      expect(pilha.minStock).toBe(20);
      expect(caneta.minStock).toBe(DEFAULT_STOCK.minStock);
    });

    it('a falta de conexão continua sendo erro e nada é guardado', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(
        new TypeError('Failed to fetch'),
      );

      await expect(updateStockMinimum('pilha', 5)).rejects.toBeInstanceOf(
        TypeError,
      );
      expect(localStorage.getItem(MINIMUMS_KEY)).toBeNull();
    });
  });

  describe('com a rota no backend', () => {
    it('grava pelo PATCH /api/v1/stock/:productId em JSON e não guarda nada no navegador', async () => {
      const saved = {
        productId: 'pilha',
        currentStock: 4,
        minStock: 3,
        idealStock: 60,
        unit: 'un',
        locationId: null,
        location: null,
        sublocation: null,
        lastEntry: null,
      };
      const fetchSpy = fakeBackend({
        'PATCH /api/v1/stock/pilha': () => Response.json(saved),
      });

      await expect(updateStockMinimum('pilha', 3)).resolves.toEqual(saved);

      const [, init] = fetchSpy.mock.calls[0];
      expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
      expect(JSON.parse(init?.body as string)).toEqual({ minStock: 3 });
      expect(localStorage.getItem(MINIMUMS_KEY)).toBeNull();
    });

    it('o 404 de produto não encontrado no PATCH continua sendo erro', async () => {
      fakeBackend({
        'GET /api/v1/products': () => Response.json([PILHA]),
        'PATCH /api/v1/stock/pilha': () =>
          Response.json(
            { statusCode: 404, message: 'Produto não encontrado' },
            { status: 404 },
          ),
      });

      await expect(updateStockMinimum('pilha', 3)).rejects.toMatchObject({
        status: 404,
      });
      expect(localStorage.getItem(MINIMUMS_KEY)).toBeNull();
    });
  });
});
