import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SalePage, SalesFilters } from '../../domain/sale/sale.types.js';
import { BACKEND_BASE_PATH, BackendRequestError } from './backendApi.js';
import {
  fetchRecentSales,
  fetchSaleDetail,
  fetchSalesPage,
  fetchSalesSummary,
  fetchTopProducts,
} from './salesApi.js';

const FILTERS: SalesFilters = {
  from: '2026-11-01',
  to: '2026-11-17',
  productId: null,
  page: 2,
};

const EMPTY_PAGE: SalePage = { items: [], totalCount: 0, page: 2, limit: 20 };

function mockFetch(response: () => Response) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => response());
}

function requestedPath(fetchSpy: ReturnType<typeof mockFetch>): string {
  return String(fetchSpy.mock.calls[0][0]).replace(BACKEND_BASE_PATH, '');
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('salesApi', () => {
  it('pede a página do período com 20 vendas', async () => {
    const fetchSpy = mockFetch(() => Response.json(EMPTY_PAGE));

    await expect(fetchSalesPage(FILTERS)).resolves.toEqual(EMPTY_PAGE);
    expect(requestedPath(fetchSpy)).toBe(
      '/api/v1/sales?from=2026-11-01&to=2026-11-17&page=2&limit=20',
    );
  });

  it('manda o produto escolhido no filtro', async () => {
    const fetchSpy = mockFetch(() => Response.json(EMPTY_PAGE));

    await fetchSalesPage({ ...FILTERS, productId: 'cafe' });
    expect(requestedPath(fetchSpy)).toContain('productId=cafe');
  });

  it('pede os 5 mais vendidos do mesmo período', async () => {
    const fetchSpy = mockFetch(() => Response.json([]));

    await expect(fetchTopProducts(FILTERS)).resolves.toEqual([]);
    expect(requestedPath(fetchSpy)).toBe(
      '/api/v1/sales/top-products?from=2026-11-01&to=2026-11-17&limit=5',
    );
  });

  it('pede o resumo do período do painel Início', async () => {
    const summary = { salesCount: 0, netTotal: 0, topProducts: [] };
    const fetchSpy = mockFetch(() => Response.json(summary));

    await expect(fetchSalesSummary(FILTERS)).resolves.toEqual(summary);
    expect(requestedPath(fetchSpy)).toBe(
      '/api/v1/sales/summary?from=2026-11-01&to=2026-11-17',
    );
  });

  it('pede as 10 vendas mais recentes do período, na primeira página', async () => {
    const fetchSpy = mockFetch(() => Response.json(EMPTY_PAGE));

    await fetchRecentSales({ from: FILTERS.from, to: FILTERS.to });
    expect(requestedPath(fetchSpy)).toBe(
      '/api/v1/sales?from=2026-11-01&to=2026-11-17&page=1&limit=10',
    );
  });

  it('resumo com erro do backend sobe como erro, sem números de exemplo', async () => {
    mockFetch(() =>
      Response.json({ message: 'Erro interno' }, { status: 500 }),
    );

    await expect(fetchSalesSummary(FILTERS)).rejects.toBeInstanceOf(
      BackendRequestError,
    );
  });

  it('lê a venda com os itens em GET /api/v1/sales/:id', async () => {
    const sale = { id: 'v1', items: [] };
    const fetchSpy = mockFetch(() => Response.json(sale));

    await expect(fetchSaleDetail('v1')).resolves.toEqual(sale);
    expect(requestedPath(fetchSpy)).toBe('/api/v1/sales/v1');
  });

  it('erro do backend sobe como erro, sem lista de exemplo', async () => {
    mockFetch(() =>
      Response.json({ message: 'Erro interno' }, { status: 500 }),
    );

    await expect(fetchSalesPage(FILTERS)).rejects.toBeInstanceOf(
      BackendRequestError,
    );
  });

  it('backend fora do ar sobe o erro de rede', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );

    await expect(fetchTopProducts(FILTERS)).rejects.toThrow('Failed to fetch');
  });
});
