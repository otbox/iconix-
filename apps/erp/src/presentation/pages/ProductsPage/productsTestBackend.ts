// Backend falso dos testes de Produtos & Preços (só para os testes). O
// cadastro de produtos responde como o real, com marca, detalhe, promoção e
// Mais Vendido dos produtos do Figma, e o estoque vem do módulo de estoque
// falso (testing/figmaStockBackend.ts): o ERP não associa mais dado de
// exemplo pelo nome do produto (#280). Histórico de preço e categorias
// respondem como o NestJS responde a uma rota que ele não tem.
import { vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import {
  createFigmaStockBackend,
  withFigmaExtras,
} from '../../../testing/figmaStockBackend.js';

// Código e EAN dos produtos do Figma, como o backend manda no produto.
const FIGMA_CODES: Record<string, Pick<Product, 'code' | 'barcode'>> = {
  pilha: { code: 'EL-012', barcode: '7891033481023' },
  trico: { code: 'TR-108', barcode: '7894321908221' },
  cafe: { code: 'AL-402', barcode: '7898877112040' },
  caixinha: { code: 'EL-890', barcode: '7893322119011' },
  mousepad: { code: 'AC-304', barcode: '7896655443210' },
  relogio: { code: 'AC-110', barcode: '7899988776655' },
};

function product(
  id: string,
  name: string,
  category: string,
  cashPrice: number,
  costPrice: number,
  minutesAgo: number,
): Product {
  const date = new Date(Date.UTC(2026, 9, 1, 12, 0) - minutesAgo * 60_000);
  return withFigmaExtras({
    id,
    name,
    category,
    cashPrice,
    // Sem o cadastro do preço de cartão nos exemplos do Figma: um valor fixo
    // acima do preço à vista (e não um múltiplo, para não coincidir com os
    // valores usados nos testes de Reajuste em Lote).
    cardPrice: cashPrice + 500,
    costPrice,
    description: null,
    imageUrl: '',
    ...(FIGMA_CODES[id] ?? { code: 'K7P2Q', barcode: null }),
    imageKey: '',
    isActiveInCatalog: true,
    createdAt: date.toISOString(),
    updatedAt: date.toISOString(),
  });
}

// Os 6 produtos do Figma, na ordem da tela (o mais novo primeiro), com os
// preços reais que o Figma mostra.
export const TRICO = product(
  'trico',
  'Tricô Acolhedor',
  'Vestuário',
  12990,
  6800,
  0,
);
export const CAFE = product(
  'cafe',
  'Café Especial Moído 500g',
  'Alimentos',
  3250,
  1850,
  1,
);
export const CAIXINHA = product(
  'caixinha',
  'Caixinha de Som BT Portátil',
  'Eletrônicos',
  9990,
  5500,
  2,
);
export const PILHA = product(
  'pilha',
  'Pilha AA Alcalina 4un',
  'Eletrônicos',
  1590,
  820,
  3,
);
export const MOUSE_PAD = product(
  'mousepad',
  'Mouse Pad Ergonômico',
  'Informática',
  2490,
  1100,
  4,
);
export const RELOGIO = product(
  'relogio',
  'Relógio Simples Minimalista',
  'Acessórios',
  8990,
  4200,
  5,
);
/** Fora do Figma e fora do catálogo: vai para a página 2. */
export const VELA = {
  ...product('vela', 'Vela Aromática', 'Casa', 2990, 1200, 6),
  isActiveInCatalog: false,
};

export const FIGMA_PRODUCTS = [
  TRICO,
  CAFE,
  CAIXINHA,
  PILHA,
  MOUSE_PAD,
  RELOGIO,
];

interface BackendOptions {
  products?: Product[];
  /** Ids cujo PATCH responde 500. */
  failPatchFor?: string[];
}

export function mockProductsBackend({
  products = [...FIGMA_PRODUCTS, VELA],
  failPatchFor = [],
}: BackendOptions = {}) {
  let stored = [...products];
  const stock = createFigmaStockBackend(() => stored);

  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      if (method === 'GET' && path === '/api/v1/products') {
        return Response.json(stored);
      }
      const stockResponse = stock.handle(method, path, init?.body);
      if (stockResponse) return stockResponse;
      const id = /^\/api\/v1\/products\/([^/]+)$/.exec(path)?.[1];
      if (method === 'PATCH' && id) {
        if (failPatchFor.includes(id)) {
          return Response.json(
            { message: 'Internal server error' },
            { status: 500 },
          );
        }
        const cashPrice = Number((init!.body as FormData).get('cashPrice'));
        stored = stored.map((item) =>
          item.id === id ? { ...item, cashPrice } : item,
        );
        return Response.json(stored.find((item) => item.id === id));
      }
      return Response.json(
        { statusCode: 404, message: `Cannot ${method} ${path}` },
        { status: 404 },
      );
    });

  const patchCalls = () =>
    spy.mock.calls
      .filter(([, init]) => init?.method === 'PATCH')
      .map(([input, init]) => ({
        path: String(input).replace(BACKEND_BASE_PATH, ''),
        cashPrice: (init!.body as FormData).get('cashPrice'),
      }));

  return { spy, patchCalls };
}
