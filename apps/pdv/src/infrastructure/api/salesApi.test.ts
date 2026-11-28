import { describe, expect, it, vi } from 'vitest';
import { priceLinesFor } from '../../domain/sale/payment.js';
import type { SaleDraft } from '../../domain/sale/sale.types.js';
import { EXAMPLE_PRODUCTS } from './provisional/exampleProducts.js';
import {
  flushUnsentSales,
  readPendingStatus,
  readUnsentSales,
  registerSale,
  resendPendingSales,
  SaleNotSavedError,
  type LocalSaleBody,
} from './salesApi.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const LOCAL_SALES_URL = 'http://localhost:3001/sales';

// A Pilha como vem do backend: id real (UUID), R$ 15,90 no Pix e R$ 17,50
// no cartão.
const pilha = {
  ...EXAMPLE_PRODUCTS.find((product) => product.code === 'EL-012')!,
  id: '8d0c3f5e-6a1b-4c2d-9e3f-0a1b2c3d4e5f',
  cardPriceInCents: 1750,
};

const ESPOSA = { id: '5a1f0c3e-0000-4000-8000-000000000002', name: 'Esposa' };

const draft: SaleDraft = {
  lines: [{ product: pilha, quantity: 2 }],
  subtotalInCents: 3180,
  discountInCents: 180,
  totalInCents: 3000,
  paymentMethod: 'cash',
  receivedInCents: 5000,
  changeInCents: 2000,
  operatorId: ESPOSA.id,
  operatorName: ESPOSA.name,
};

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const offline = async (): Promise<Response> => {
  throw new TypeError('Failed to fetch');
};

type Route = (url: string, init?: RequestInit) => Promise<Response>;

/** API local (http://localhost:3001) de mentira; o backend nunca é chamado. */
function mockFetch(localApi: Route = offline) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith('/backend/')) {
      throw new Error(`O caixa não chama mais o backend: ${url}`);
    }
    return localApi(url, init);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function postedBodies(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls
    .filter(([url, init]) => url === LOCAL_SALES_URL && init?.method === 'POST')
    .map(([, init]) => JSON.parse(init!.body as string) as LocalSaleBody);
}

/** API local que guarda as vendas pelo id, como a de verdade. */
function fakeLocalApi() {
  const saved = new Map<string, LocalSaleBody>();
  const route: Route = async (url, init) => {
    if (url === LOCAL_SALES_URL && init?.method === 'POST') {
      const body = JSON.parse(init.body as string) as LocalSaleBody;
      const created = !saved.has(body.id);
      if (created) saved.set(body.id, body);
      return jsonResponse({ ...body, synced: false }, created ? 201 : 200);
    }
    if (url.endsWith('/sales?synced=false')) {
      return jsonResponse([...saved.values()]);
    }
    return jsonResponse({ message: 'Not Found' }, 404);
  };
  return { saved, route };
}

describe('registerSale', () => {
  it('grava a venda completa na API local, em centavos, com o operador e o número', async () => {
    const fetchMock = mockFetch(async () =>
      jsonResponse({ id: 'x', synced: false, stockWarnings: [] }, 201),
    );

    const sale = await registerSale(draft);

    expect(sale.id).toMatch(UUID_PATTERN);
    expect(postedBodies(fetchMock)).toEqual([
      {
        id: sale.id,
        number: 'OFF-0001',
        items: [
          {
            productId: pilha.id,
            name: 'Pilha AA Alcalina 4un',
            quantity: 2,
            unitPrice: 1590,
          },
        ],
        paymentMethod: 'cash',
        receivedAmount: 5000,
        discount: 180,
        soldAt: sale.createdAt,
        operatorId: ESPOSA.id,
        operatorName: 'Esposa',
      },
    ]);
    expect(sale).toMatchObject({
      number: 'OFF-0001',
      operatorName: 'Esposa',
      savedOnlyInBrowser: false,
      synced: false,
    });
  });

  it('no cartão, manda o preço base e nenhum valor recebido', async () => {
    const fetchMock = mockFetch(async () => jsonResponse({}, 201));

    await registerSale({
      ...draft,
      lines: priceLinesFor(draft.lines, 'card'),
      subtotalInCents: 3500,
      discountInCents: 0,
      totalInCents: 3500,
      paymentMethod: 'card',
      receivedInCents: null,
      changeInCents: null,
    });

    const [body] = postedBodies(fetchMock);
    expect(body.paymentMethod).toBe('card');
    expect(body.items[0].unitPrice).toBe(1750);
    expect(body).not.toHaveProperty('receivedAmount');
    expect(body).not.toHaveProperty('discount');
  });

  it('devolve o envio na hora (synced) e os avisos de estoque da API local', async () => {
    const stockWarnings = [
      { productId: pilha.id, name: 'Pilha AA', stockQuantity: -1 },
    ];
    mockFetch(async () => jsonResponse({ synced: true, stockWarnings }, 201));

    const sale = await registerSale(draft);

    expect(sale.synced).toBe(true);
    expect(sale.stockWarnings).toEqual(stockWarnings);
  });

  it('numera as vendas em sequência', async () => {
    mockFetch(async () => jsonResponse({ synced: false }, 201));

    const first = await registerSale(draft);
    const second = await registerSale(draft);

    expect(first.number).toBe('OFF-0001');
    expect(second.number).toBe('OFF-0002');
  });

  it('sem a API local, guarda a venda inteira no navegador com o mesmo id', async () => {
    mockFetch();

    const sale = await registerSale(draft);

    expect(sale.savedOnlyInBrowser).toBe(true);
    expect(sale.synced).toBe(false);
    expect(readUnsentSales()).toEqual([
      expect.objectContaining({
        id: sale.id,
        number: 'OFF-0001',
        operatorId: ESPOSA.id,
      }),
    ]);
  });

  it('avisa quando nem a API local nem o navegador guardaram a venda', async () => {
    mockFetch();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });

    await expect(registerSale(draft)).rejects.toBeInstanceOf(SaleNotSavedError);
  });
});

describe('vendas que ficaram no navegador', () => {
  it('a API local volta: elas vão para ela com o mesmo id e saem do navegador', async () => {
    mockFetch();
    const sale = await registerSale(draft);
    const api = fakeLocalApi();
    const fetchMock = mockFetch(api.route);

    const result = await flushUnsentSales();

    expect(result).toMatchObject({ saved: 1, localApiAvailable: true });
    expect(postedBodies(fetchMock)[0].id).toBe(sale.id);
    expect(readUnsentSales()).toEqual([]);
    // De novo não duplica: a API local reconhece o id.
    await flushUnsentSales();
    expect(api.saved.size).toBe(1);
  });

  it('a API local continua fora: nada sai do navegador', async () => {
    mockFetch();
    await registerSale(draft);
    await registerSale(draft);

    const result = await flushUnsentSales();

    expect(result).toEqual({
      saved: 0,
      keptInBrowser: 2,
      refused: [],
      localApiAvailable: false,
    });
    expect(readUnsentSales()).toHaveLength(2);
  });

  it('as pendentes da versão anterior passam para a API local sem se perder', async () => {
    const legacyId = '0f0e0d0c-0000-4000-8000-000000000001';
    const browserId = '0f0e0d0c-0000-4000-8000-000000000002';
    window.localStorage.setItem(
      'pdv.pendingSales',
      JSON.stringify([
        {
          number: 'OFF-0007',
          body: {
            id: legacyId,
            items: [{ productId: pilha.id, quantity: 1, unitPrice: 1590 }],
            paymentMethod: 'cash',
            receivedAmount: 2000,
            soldAt: '2026-10-05T14:00:00.000Z',
          },
        },
        // A mesma venda também ficou inteira no navegador: vai uma vez só.
        {
          number: 'OFF-0008',
          body: {
            id: browserId,
            items: [{ productId: pilha.id, quantity: 2, unitPrice: 1590 }],
            paymentMethod: 'cash',
            soldAt: '2026-10-05T15:00:00.000Z',
          },
        },
      ]),
    );
    window.localStorage.setItem(
      'pdv.browserSales',
      JSON.stringify([
        {
          id: browserId,
          number: 'OFF-0008',
          createdAt: '2026-10-05T15:00:00.000Z',
          lines: [{ product: pilha, quantity: 2 }],
          paymentMethod: 'cash',
          receivedInCents: 4000,
          discountInCents: 0,
          operatorName: 'Carlos',
        },
      ]),
    );
    window.localStorage.setItem('pdv.saleExtras', JSON.stringify({}));
    const api = fakeLocalApi();
    mockFetch(api.route);

    await expect(readPendingStatus()).resolves.toEqual({
      count: 2,
      localApiAvailable: true,
    });
    await flushUnsentSales();

    expect([...api.saved.values()]).toEqual([
      {
        id: legacyId,
        number: 'OFF-0007',
        items: [{ productId: pilha.id, quantity: 1, unitPrice: 1590 }],
        paymentMethod: 'cash',
        receivedAmount: 2000,
        soldAt: '2026-10-05T14:00:00.000Z',
      },
      expect.objectContaining({
        id: browserId,
        number: 'OFF-0008',
        items: [
          {
            productId: pilha.id,
            name: 'Pilha AA Alcalina 4un',
            quantity: 2,
            unitPrice: 1590,
          },
        ],
      }),
    ]);
    expect(window.localStorage.getItem('pdv.pendingSales')).toBeNull();
    expect(window.localStorage.getItem('pdv.browserSales')).toBeNull();
    expect(window.localStorage.getItem('pdv.saleExtras')).toBeNull();
    expect(readUnsentSales()).toEqual([]);
  });

  it('venda recusada pela API local fica no navegador e as outras seguem', async () => {
    mockFetch();
    const refused = await registerSale(draft);
    await registerSale(draft);
    const api = fakeLocalApi();
    mockFetch(async (url, init) => {
      const body = init?.body ? JSON.parse(init.body as string) : null;
      if (body?.id === refused.id) {
        return jsonResponse({ message: ['number must be a string'] }, 400);
      }
      return api.route(url, init);
    });

    const result = await flushUnsentSales();

    expect(result.saved).toBe(1);
    expect(result.refused).toEqual([
      {
        number: refused.number,
        reason: 'o serviço local não aceitou os dados da venda',
      },
    ]);
    expect(readUnsentSales().map((sale) => sale.id)).toEqual([refused.id]);
  });
});

describe('readPendingStatus', () => {
  it('soma as pendentes da API local (GET /sales?synced=false) e as do navegador', async () => {
    mockFetch();
    await registerSale(draft);
    mockFetch(async () => jsonResponse([{ id: 'a' }, { id: 'b' }]));

    await expect(readPendingStatus()).resolves.toEqual({
      count: 3,
      localApiAvailable: true,
    });
  });

  it('sem a API local, conta só as do navegador', async () => {
    mockFetch();
    await registerSale(draft);

    await expect(readPendingStatus()).resolves.toEqual({
      count: 1,
      localApiAvailable: false,
    });
  });
});

describe('resendPendingSales', () => {
  it('passa as do navegador e pede o envio à API local (POST /sales/sync)', async () => {
    mockFetch();
    await registerSale(draft);
    const api = fakeLocalApi();
    const fetchMock = mockFetch(async (url, init) => {
      if (url.endsWith('/sales/sync')) {
        return jsonResponse({
          sent: 1,
          notSent: 0,
          refused: [{ number: 'OFF-0003', reason: 'Produto não encontrado' }],
          localOnly: ['OFF-0002'],
          stockWarnings: [],
        });
      }
      return api.route(url, init);
    });

    const summary = await resendPendingSales();

    expect(api.saved.size).toBe(1);
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          url === 'http://localhost:3001/sales/sync' && init?.method === 'POST',
      ),
    ).toBe(true);
    expect(summary).toEqual({
      sent: 1,
      notSent: 0,
      refused: [{ number: 'OFF-0003', reason: 'Produto não encontrado' }],
      withExampleProducts: ['OFF-0002'],
      stockWarnings: [],
      keptInBrowser: 0,
      localApiDown: false,
    });
  });

  it('sem a API local, diz que as vendas continuam no navegador', async () => {
    mockFetch();
    await registerSale(draft);

    await expect(resendPendingSales()).resolves.toMatchObject({
      keptInBrowser: 1,
      localApiDown: true,
      sent: 0,
    });
  });
});
