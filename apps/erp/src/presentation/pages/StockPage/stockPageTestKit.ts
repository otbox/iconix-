// Peças comuns aos testes da tela de Estoque: produtos de exemplo, o backend
// falso (cadastro de produtos e estoque, com estado em memória) e a abertura
// do ERP já em /estoque. Só os testes importam este arquivo.
import { render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import type { StockMovement } from '../../../domain/stock/stock.types.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { routes } from '../../../routes.js';
import { withFigmaExtras } from '../../../testing/figmaExtras.js';
import { PHONE_MEDIA_QUERY } from '../../hooks/useMediaQuery.js';
import { createStockBackend, notFound } from './stockTestBackend.js';

export { TEST_NOW } from './stockTestBackend.js';

// Código e EAN dos produtos do Figma, como o backend manda no produto.
const FIGMA_CODES: Record<string, Pick<Product, 'code' | 'barcode'>> = {
  pilha: { code: 'EL-012', barcode: '7891033481023' },
  trico: { code: 'TR-108', barcode: '7894321908221' },
  cafe: { code: 'AL-402', barcode: '7898877112040' },
  caixinha: { code: 'EL-890', barcode: '7893322119011' },
  'mouse-pad': { code: 'AC-304', barcode: '7896655443210' },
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
    subcategoryId: null,
    subcategory: null,
    basePrice: 1749,
    pixDiscountPercent: 9.09,
    pixDiscountAmount: 159,
    pixPrice: 1590,
    costPrice: 820,
    minStock: 0,
    description: null,
    imageUrl: `https://fotos.example/${id}.jpg`,
    ...(FIGMA_CODES[id] ?? { code: 'K7P2Q', barcode: null }),
    imageKey: `products/${id}.jpg`,
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    createdAt,
    updatedAt: createdAt,
  });
}

// Os 6 produtos do Figma, cadastrados por último para abrirem a página 1 na
// ordem da tela. O estoque deles está em STOCK_SEED.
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
    'mouse-pad',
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
// GET /api/v1/products e as rotas de estoque (stockTestBackend.ts). Uma rota
// que não existe responde como o NestJS responde.
export function mockBackend(
  products: Product[] = ALL_PRODUCTS,
  movements: StockMovement[] = [],
  minimums: Record<string, number> = {},
) {
  const stock = createStockBackend(products, movements, minimums);
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      if (method === 'GET' && path === '/api/v1/products') {
        return Response.json(products);
      }
      // Busca da entrada por leitura (#308): EAN exato ou código interno,
      // com ou sem "#", em qualquer caixa.
      const byCode = /^\/api\/v1\/products\/by-code\/(.+)$/.exec(path)?.[1];
      if (method === 'GET' && byCode) {
        const code = decodeURIComponent(byCode);
        const internal = code.replace(/^#/, '').toUpperCase();
        const found = products.find(
          (product) => product.barcode === code || product.code === internal,
        );
        return found
          ? Response.json(found)
          : Response.json(
              {
                statusCode: 404,
                message: `Nenhum produto com o código ${code}.`,
              },
              { status: 404 },
            );
      }
      if (path === '/api/v1/auth/refresh') {
        return Response.json({
          accessToken: 'at-1',
          user: { name: 'Sergio', role: 'Administrador' },
        });
      }
      return stock.answer(method, path, init?.body) ?? notFound(method, path);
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
  // A 1ª carga da tela passa de 1 s no runner da CI.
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
