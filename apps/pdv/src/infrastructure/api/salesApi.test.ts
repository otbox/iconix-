import { describe, expect, it, vi } from 'vitest';
import type { SaleDraft } from '../../domain/sale/sale.types.js';
import { readPendingSales } from './backendSalesApi.js';
import { EXAMPLE_PRODUCTS } from './provisional/exampleProducts.js';
import {
  isLocalApiAvailable,
  readBrowserOnlySales,
  registerSale,
  SaleNotSavedError,
} from './salesApi.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// A Pilha como vem do backend: id real (UUID), com os códigos do exemplo.
const pilha = {
  ...EXAMPLE_PRODUCTS.find((product) => product.code === 'EL-012')!,
  id: '8d0c3f5e-6a1b-4c2d-9e3f-0a1b2c3d4e5f',
};

const draft: SaleDraft = {
  lines: [{ product: pilha, quantity: 2 }],
  subtotalInCents: 3180,
  discountInCents: 180,
  totalInCents: 3000,
  paymentMethod: 'cash',
  receivedInCents: 5000,
  changeInCents: 2000,
  operatorName: 'Carlos',
};

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const offline = async () => {
  throw new TypeError('Failed to fetch');
};

type Route = (init?: RequestInit) => Promise<Response>;

/** API local (http://localhost:3001) e backend (/backend) de mentira. */
function mockFetch({
  localApi = offline,
  backend = offline,
}: {
  localApi?: Route;
  backend?: Route;
}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
    url.startsWith('/backend/') ? backend(init) : localApi(init),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function bodyOf(fetchMock: ReturnType<typeof mockFetch>, url: string) {
  const call = fetchMock.mock.calls.find(([calledUrl]) => calledUrl === url);
  return JSON.parse(call![1]!.body as string);
}

describe('registerSale', () => {
  it('grava pelo POST /sales com os itens em JSON e o total em reais', async () => {
    const fetchMock = mockFetch({
      localApi: async () =>
        jsonResponse(
          {
            id: 'uuid-1',
            items: '[]',
            total: 30,
            synced: false,
            createdAt: '2026-10-05T17:32:00.000Z',
          },
          201,
        ),
    });

    const sale = await registerSale(draft);

    const body = bodyOf(fetchMock, 'http://localhost:3001/sales');
    expect(body.total).toBe(30);
    expect(JSON.parse(body.items)).toEqual([
      {
        productId: pilha.id,
        sku: 'EL-012',
        barcode: '7891033481023',
        name: 'Pilha AA Alcalina 4un',
        quantity: 2,
        unitPriceInCents: 1590,
        totalInCents: 3180,
      },
    ]);
    expect(sale).toMatchObject({
      number: 'OFF-0001',
      createdAt: '2026-10-05T17:32:00.000Z',
      savedOnlyInBrowser: false,
      totalInCents: 3000,
    });
    // Número, pagamento e troco ficam no terminal, pelo id da API local.
    expect(
      JSON.parse(window.localStorage.getItem('pdv.saleExtras')!)['uuid-1'],
    ).toMatchObject({
      saleId: sale.id,
      number: 'OFF-0001',
      paymentMethod: 'cash',
      receivedInCents: 5000,
      changeInCents: 2000,
      discountInCents: 180,
    });
  });

  it('envia ao backend com o id do terminal, em centavos, e devolve os avisos de estoque', async () => {
    const stockWarnings = [
      { productId: pilha.id, name: 'Pilha AA', stockQuantity: -1 },
    ];
    const fetchMock = mockFetch({
      localApi: async () => jsonResponse({ id: 'uuid-1' }, 201),
      backend: async () =>
        jsonResponse({ id: 'x', total: 3000, stockWarnings }, 201),
    });

    const sale = await registerSale(draft);

    const body = bodyOf(fetchMock, '/backend/api/v1/sales');
    expect(sale.id).toMatch(UUID_PATTERN);
    expect(body).toEqual({
      id: sale.id,
      items: [{ productId: pilha.id, quantity: 2, unitPrice: 1590 }],
      paymentMethod: 'cash',
      receivedAmount: 5000,
      discount: 180,
      soldAt: expect.any(String),
    });
    expect(sale.synced).toBe(true);
    expect(sale.stockWarnings).toEqual(stockWarnings);
    expect(readPendingSales()).toEqual([]);
  });

  it.each([
    ['não responde', offline],
    [
      'recusa a venda (produto inexistente)',
      async () => jsonResponse({ message: 'Produto não encontrado' }, 404),
    ],
  ])(
    'deixa a venda pendente no terminal quando o backend %s',
    async (_, backend) => {
      mockFetch({
        localApi: async () => jsonResponse({ id: 'uuid-1' }, 201),
        backend,
      });

      const sale = await registerSale(draft);

      expect(sale.synced).toBe(false);
      expect(sale.stockWarnings).toEqual([]);
      expect(readPendingSales()).toEqual([
        {
          number: 'OFF-0001',
          body: expect.objectContaining({ id: sale.id }),
        },
      ]);
    },
  );

  it('numera as vendas em sequência', async () => {
    mockFetch({
      localApi: async () =>
        jsonResponse({ id: crypto.randomUUID(), synced: false }, 201),
    });

    const first = await registerSale(draft);
    const second = await registerSale(draft);

    expect(first.number).toBe('OFF-0001');
    expect(second.number).toBe('OFF-0002');
  });

  it('guarda a venda no navegador quando a API local não responde', async () => {
    mockFetch({});

    const sale = await registerSale(draft);

    expect(sale.savedOnlyInBrowser).toBe(true);
    expect(sale.synced).toBe(false);
    expect(readBrowserOnlySales()).toEqual([sale]);
  });

  it('também guarda no navegador quando a API local recusa a venda', async () => {
    mockFetch({ localApi: async () => jsonResponse({ message: 'erro' }, 500) });

    const sale = await registerSale(draft);

    expect(sale.savedOnlyInBrowser).toBe(true);
    expect(readBrowserOnlySales()).toHaveLength(1);
  });

  it('avisa quando nem a API local, nem o backend, nem o navegador guardaram a venda', async () => {
    mockFetch({});
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });

    await expect(registerSale(draft)).rejects.toBeInstanceOf(SaleNotSavedError);
  });
});

describe('isLocalApiAvailable', () => {
  it('diz se a API local responde ao GET /sales', async () => {
    mockFetch({ localApi: async () => jsonResponse([]) });
    await expect(isLocalApiAvailable()).resolves.toBe(true);

    mockFetch({});
    await expect(isLocalApiAvailable()).resolves.toBe(false);
  });
});
