// Backend falso do Histórico de Vendas e do Início, como o servidor
// responde: filtra pelo período (dias locais, inclusivos), pagina, ordena da
// mais recente e monta os mais vendidos e o resumo. Só os testes importam
// este arquivo.
import { render } from '@testing-library/react';
import { createElement } from 'react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import type { SaleDetail } from '../../../domain/sale/sale.types.js';
import { toDateKey } from '../../../domain/sale/salesFilters.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { routes } from '../../../routes.js';

/** Terça-feira, 17/11/2026, 17:00 no fuso do navegador. */
export const TEST_NOW = new Date(2026, 10, 17, 17, 0);

function at(day: number, hour: number, minute: number): string {
  return new Date(2026, 10, day, hour, minute).toISOString();
}

function sale(
  id: string,
  soldAt: string,
  items: Array<
    [productId: string, name: string, quantity: number, unitPrice: number]
  >,
  discount = 0,
): SaleDetail {
  const lines = items.map(([productId, name, quantity, unitPrice]) => ({
    productId,
    name,
    quantity,
    unitPrice,
    total: quantity * unitPrice,
  }));
  const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
  return {
    id,
    soldAt,
    subtotal,
    discount,
    total: subtotal - discount,
    paymentMethod: 'cash',
    receivedAmount: subtotal - discount + 1000,
    items: lines,
  };
}

// Três vendas hoje (a das 16:42 é a mais recente) e uma de dez dias atrás.
export const TEST_SALES: SaleDetail[] = [
  sale('venda-1615', at(17, 16, 15), [['cafe', 'Café Especial 500g', 2, 3290]]),
  sale(
    'venda-1642',
    at(17, 16, 42),
    [
      ['caixa-som', 'Caixa de Som Bluetooth', 1, 8290],
      ['cabo', 'Cabo USB-C 1,5m', 1, 2990],
      ['pilha', 'Pilha AA Alcalina 4un', 2, 1710],
    ],
    1000,
  ),
  sale('venda-0905', at(17, 9, 5), [
    ['pilha', 'Pilha AA Alcalina 4un', 1, 1710],
  ]),
  sale('venda-antiga', at(7, 11, 0), [['cabo', 'Cabo USB-C 1,5m', 5, 2990]]),
];

export const TEST_PRODUCTS = [
  { id: 'cafe', name: 'Café Especial 500g' },
  { id: 'pilha', name: 'Pilha AA Alcalina 4un' },
];

function inPeriod(detail: SaleDetail, params: URLSearchParams): boolean {
  const day = toDateKey(new Date(detail.soldAt));
  return day >= (params.get('from') ?? '') && day <= (params.get('to') ?? '');
}

/** Os mais vendidos do período por unidades (desempate pelo valor). */
function topProducts(
  sales: SaleDetail[],
  params: URLSearchParams,
  limit: number,
) {
  const byProduct = new Map<
    string,
    { productId: string; name: string; quantity: number; total: number }
  >();
  for (const detail of sales.filter((d) => inPeriod(d, params))) {
    for (const item of detail.items) {
      const row = byProduct.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        quantity: 0,
        total: 0,
      };
      row.quantity += item.quantity;
      row.total += item.total;
      byProduct.set(item.productId, row);
    }
  }
  return [...byProduct.values()]
    .sort((a, b) => b.quantity - a.quantity || b.total - a.total)
    .slice(0, limit);
}

type Options = {
  sales?: SaleDetail[];
  down?: boolean;
  /** Segura a resposta das vendas até a promise resolver. */
  gate?: Promise<void>;
};

/**
 * fetch falso: sessão do Sergio, produtos e as rotas de vendas. Com down,
 * as rotas de vendas falham como um backend fora do ar.
 */
export function mockSalesBackend({
  sales = TEST_SALES,
  down = false,
  gate,
}: Options = {}) {
  const state = { down };
  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const url = new URL(
        String(input).replace(BACKEND_BASE_PATH, ''),
        'http://erp.test',
      );
      const method = init?.method ?? 'GET';
      if (url.pathname === '/api/v1/auth/refresh') {
        return Response.json({
          accessToken: 'at-1',
          user: { name: 'Sergio', role: 'Administrador' },
        });
      }
      if (url.pathname === '/api/v1/products') {
        return Response.json(TEST_PRODUCTS);
      }
      if (url.pathname.startsWith('/api/v1/sales') && state.down) {
        throw new TypeError('Failed to fetch');
      }
      const params = url.searchParams;
      if (method === 'GET' && url.pathname === '/api/v1/sales') {
        if (gate) await gate;
        const productId = params.get('productId');
        const found = sales
          .filter((detail) => inPeriod(detail, params))
          .filter(
            (detail) =>
              !productId ||
              detail.items.some((item) => item.productId === productId),
          )
          .sort((a, b) => b.soldAt.localeCompare(a.soldAt));
        const page = Number(params.get('page') ?? 1);
        const limit = Number(params.get('limit') ?? 20);
        return Response.json({
          items: found
            .slice((page - 1) * limit, page * limit)
            .map(({ items, receivedAmount: _received, ...summary }) => ({
              ...summary,
              itemsCount: items.reduce((sum, item) => sum + item.quantity, 0),
            })),
          totalCount: found.length,
          page,
          limit,
        });
      }
      if (method === 'GET' && url.pathname === '/api/v1/sales/top-products') {
        return Response.json(
          topProducts(sales, params, Number(params.get('limit') ?? 5)),
        );
      }
      if (method === 'GET' && url.pathname === '/api/v1/sales/summary') {
        const found = sales.filter((detail) => inPeriod(detail, params));
        const sum = (field: 'subtotal' | 'discount' | 'total') =>
          found.reduce((total, detail) => total + detail[field], 0);
        const netTotal = sum('total');
        const latest =
          found
            .map((d) => d.soldAt)
            .sort()
            .at(-1) ?? null;
        return Response.json({
          from: params.get('from'),
          to: params.get('to'),
          salesCount: found.length,
          grossTotal: sum('subtotal'),
          discountTotal: sum('discount'),
          netTotal,
          averageTicket:
            found.length === 0 ? 0 : Math.round(netTotal / found.length),
          byPaymentMethod:
            found.length === 0
              ? []
              : [
                  {
                    paymentMethod: 'cash',
                    salesCount: found.length,
                    total: netTotal,
                  },
                ],
          topProducts: topProducts(sales, params, 5),
          lastSoldAt: latest,
        });
      }
      const id = /^\/api\/v1\/sales\/([^/]+)$/.exec(url.pathname)?.[1];
      const detail = sales.find((d) => d.id === id);
      if (method === 'GET' && detail) return Response.json(detail);
      return Response.json(
        { statusCode: 404, message: `Cannot ${method} ${url.pathname}` },
        { status: 404 },
      );
    });

  /** Os caminhos de vendas pedidos, na ordem. */
  function salesRequests(): string[] {
    return spy.mock.calls
      .map(([input]) => String(input).replace(BACKEND_BASE_PATH, ''))
      .filter((path) => path.startsWith('/api/v1/sales'));
  }

  return {
    spy,
    salesRequests,
    setDown: (value: boolean) => {
      state.down = value;
    },
  };
}

/** O ERP de verdade (moldura e rotas) aberto no caminho pedido. */
export function renderSalesHistory(path = '/historico-de-vendas') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(createElement(RouterProvider, { router }));
  return { router, user: userEvent.setup() };
}
