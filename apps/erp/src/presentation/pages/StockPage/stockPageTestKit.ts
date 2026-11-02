// Peças comuns aos testes da tela de Estoque: produtos de exemplo, o backend
// falso (o cadastro de produtos e o módulo de estoque com os dados do Figma,
// testing/figmaStockBackend.ts) e a abertura do ERP já em /estoque. Só os
// testes importam este arquivo.
import { render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { routes } from '../../../routes.js';
import {
  createFigmaStockBackend,
  type FigmaStockBackend,
  withFigmaExtras,
} from '../../../testing/figmaStockBackend.js';
import { PHONE_MEDIA_QUERY } from '../../hooks/useMediaQuery.js';

/** Segunda-feira, 05/10/2026, 15:00 no fuso do navegador. */
export const TEST_NOW = new Date(2026, 9, 5, 15, 0);

// Código e EAN dos produtos do Figma, como o backend manda no produto.
const FIGMA_CODES: Record<string, Pick<Product, 'code' | 'barcode'>> = {
  pilha: { code: 'EL-012', barcode: '7891033481023' },
  trico: { code: 'TR-108', barcode: '7894321908221' },
  cafe: { code: 'AL-402', barcode: '7898877112040' },
  caixinha: { code: 'EL-890', barcode: '7893322119011' },
  mousepad: { code: 'AC-304', barcode: '7896655443210' },
  relogio: { code: 'AC-110', barcode: '7899988776655' },
};

function makeProduct(
  id: string,
  name: string,
  category: string,
  createdAt: string,
): Product {
  return withFigmaExtras({
    id,
    name,
    category,
    cashPrice: 1590,
    cardPrice: 1749,
    costPrice: 820,
    description: null,
    imageUrl: `https://fotos.example/${id}.jpg`,
    ...(FIGMA_CODES[id] ?? { code: 'K7P2Q', barcode: null }),
    imageKey: `products/${id}.jpg`,
    isActiveInCatalog: true,
    createdAt,
    updatedAt: createdAt,
  });
}

// Os 6 produtos do Figma, cadastrados por último para abrirem a página 1 na
// ordem da tela; o módulo de estoque falso (testing/figmaStockBackend.ts)
// dá o estoque deles pelo id.
export const FIGMA_PRODUCTS: Product[] = [
  makeProduct(
    'pilha',
    'Pilha AA Alcalina 4un',
    'Eletrônicos',
    '2026-10-01T12:00:00.000Z',
  ),
  makeProduct(
    'trico',
    'Tricô Acolhedor Tam M/G',
    'Vestuário',
    '2026-10-01T11:00:00.000Z',
  ),
  makeProduct(
    'cafe',
    'Café Especial Moído 500g',
    'Alimentos',
    '2026-10-01T10:00:00.000Z',
  ),
  makeProduct(
    'caixinha',
    'Caixinha de Som BT',
    'Eletrônicos',
    '2026-10-01T09:00:00.000Z',
  ),
  makeProduct(
    'mousepad',
    'Mouse Pad Ergonômico',
    'Eletrônicos',
    '2026-10-01T08:00:00.000Z',
  ),
  makeProduct(
    'relogio',
    'Relógio Minimalista Couro',
    'Outros',
    '2026-10-01T07:00:00.000Z',
  ),
];

// Mais 14 produtos fora do Figma (estoque padrão, 30 un no Depósito), para
// a paginação ter 20 linhas.
export const OTHER_PRODUCTS: Product[] = Array.from({ length: 14 }, (_, i) => {
  const number = String(i + 1).padStart(2, '0');
  return makeProduct(
    `caderno-${number}`,
    `Caderno ${number}`,
    'Papelaria',
    `2026-09-${number}T12:00:00.000Z`,
  );
});

export const ALL_PRODUCTS = [...FIGMA_PRODUCTS, ...OTHER_PRODUCTS];

/** O EAN da Pilha AA no Figma. */
export const PILHA_EAN = '7891033481023';

// Backend falso: o Sergio já logado (o cookie de refresh retoma a sessão),
// GET /api/v1/products e o módulo de estoque com os dados do Figma. As
// categorias respondem como o NestJS responde a uma rota que não tem.
let stock: FigmaStockBackend | null = null;

/** Movimentações e mínimos já gravados no backend falso do mockBackend. */
export function seedStock(data: Parameters<FigmaStockBackend['seed']>[0]) {
  stock?.seed(data);
}

export function mockBackend(products: Product[] = ALL_PRODUCTS) {
  stock = createFigmaStockBackend(() => products);
  const current = stock;
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      if (method === 'GET' && path === '/api/v1/products') {
        return Response.json(products);
      }
      const stockResponse = current.handle(method, path, init?.body);
      if (stockResponse) return stockResponse;
      if (path === '/api/v1/auth/refresh') {
        return Response.json({
          accessToken: 'at-1',
          user: { name: 'Sergio', role: 'Administrador' },
        });
      }
      return Response.json(
        { statusCode: 404, message: `Cannot ${method} ${path}` },
        { status: 404 },
      );
    });
}

// O jsdom não tem matchMedia; aqui ele responde como um celular.
export function mockPhoneScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === PHONE_MEDIA_QUERY,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** O ERP de verdade (moldura e rotas) aberto no caminho pedido. */
export function renderApp(path: string = ROUTE_PATHS.stock) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(createElement(RouterProvider, { router }));
  return { router, user: userEvent.setup() };
}

/**
 * Abre /estoque e espera a tabela carregar. O prazo é maior que o padrão de
 * 1 s: na CI, com a suíte inteira em paralelo, a primeira renderização da
 * página pode passar disso.
 */
export async function renderStockPage() {
  const result = renderApp();
  await screen.findByRole(
    'row',
    { name: /Pilha AA Alcalina 4un/ },
    { timeout: 5000 },
  );
  return result;
}

/** Linha da tabela de um produto, achada pelo nome. */
export function getRow(name: string | RegExp) {
  return screen.getByRole('row', { name });
}

/** As linhas de produto da tabela (sem o cabeçalho). */
export function getProductRows() {
  const [, body] = screen.getAllByRole('rowgroup');
  return within(body).queryAllByRole('row');
}
