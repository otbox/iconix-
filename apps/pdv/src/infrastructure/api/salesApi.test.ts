import { describe, expect, it, vi } from 'vitest';
import type { SaleDraft } from '../../domain/sale/sale.types.js';
import { EXAMPLE_PRODUCTS } from './provisional/exampleProducts.js';
import {
  fetchPendingSalesStatus,
  readBrowserOnlySales,
  registerSale,
  SaleNotSavedError,
} from './salesApi.js';

const pilha = EXAMPLE_PRODUCTS.find((product) => product.sku === 'EL-012')!;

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

describe('registerSale', () => {
  it('grava pelo POST /sales com os itens em JSON e o total em reais', async () => {
    const fetchMock = vi.fn(async () =>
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
    );
    vi.stubGlobal('fetch', fetchMock);

    const sale = await registerSale(draft);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe('http://localhost:3001/sales');
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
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
      id: 'uuid-1',
      number: 'OFF-0001',
      createdAt: '2026-10-05T17:32:00.000Z',
      synced: false,
      savedOnlyInBrowser: false,
      totalInCents: 3000,
    });
    // Número, pagamento e troco ficam no terminal, pelo id da venda.
    expect(
      JSON.parse(window.localStorage.getItem('pdv.saleExtras')!)['uuid-1'],
    ).toMatchObject({
      number: 'OFF-0001',
      paymentMethod: 'cash',
      receivedInCents: 5000,
      changeInCents: 2000,
      discountInCents: 180,
    });
  });

  it('numera as vendas em sequência', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ id: crypto.randomUUID(), synced: false }, 201),
      ),
    );

    const first = await registerSale(draft);
    const second = await registerSale(draft);

    expect(first.number).toBe('OFF-0001');
    expect(second.number).toBe('OFF-0002');
  });

  it('guarda a venda no navegador quando a API local não responde', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    const sale = await registerSale(draft);

    expect(sale.savedOnlyInBrowser).toBe(true);
    expect(sale.synced).toBe(false);
    expect(readBrowserOnlySales()).toEqual([sale]);
  });

  it('também guarda no navegador quando a API local recusa a venda', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ message: 'erro' }, 500)),
    );

    const sale = await registerSale(draft);

    expect(sale.savedOnlyInBrowser).toBe(true);
    expect(readBrowserOnlySales()).toHaveLength(1);
  });

  it('avisa quando nem a API local nem o navegador guardaram a venda', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });

    await expect(registerSale(draft)).rejects.toBeInstanceOf(SaleNotSavedError);
  });
});

describe('fetchPendingSalesStatus', () => {
  it('conta as vendas não sincronizadas da API local e as do navegador', async () => {
    window.localStorage.setItem(
      'pdv.browserSales',
      JSON.stringify([{ id: 'local-1' }]),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse([
          { id: 'a', synced: false },
          { id: 'b', synced: true },
          { id: 'c', synced: false },
        ]),
      ),
    );

    await expect(fetchPendingSalesStatus()).resolves.toEqual({
      count: 3,
      localApiAvailable: true,
    });
  });

  it('sem a API local, conta só as vendas do navegador', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    await expect(fetchPendingSalesStatus()).resolves.toEqual({
      count: 0,
      localApiAvailable: false,
    });
  });
});
