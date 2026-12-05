// Backend falso dos testes de Produtos & Preços (só para os testes). O
// cadastro de produtos e o estoque (stockTestBackend.ts) respondem como o
// real; histórico de preço e categorias ainda não existem no backend e
// respondem como o NestJS responde a uma rota que ele não tem, então a tela
// usa os dados provisórios (#131).
import { vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { calculatePixPricing } from '../../../domain/product/pricing.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { withFigmaExtras } from '../../../testing/figmaExtras.js';
import { createStockBackend } from '../StockPage/stockTestBackend.js';

// Código e EAN dos produtos do Figma, como o backend manda no produto.
const FIGMA_CODES: Record<string, Pick<Product, 'code' | 'barcode'>> = {
  pilha: { code: 'EL-012', barcode: '7891033481023' },
  trico: { code: 'TR-108', barcode: '7894321908221' },
  cafe: { code: 'AL-402', barcode: '7898877112040' },
  caixinha: { code: 'EL-890', barcode: '7893322119011' },
  'mouse-pad': { code: 'AC-304', barcode: '7896655443210' },
  relogio: { code: 'AC-110', barcode: '7899988776655' },
};

function product(
  id: string,
  name: string,
  category: string,
  pixPrice: number,
  costPrice: number,
  minutesAgo: number,
): Product {
  const date = new Date(Date.UTC(2026, 9, 1, 12, 0) - minutesAgo * 60_000);
  return withFigmaExtras({
    id,
    name,
    category,
    subcategoryId: null,
    subcategory: null,
    pixPrice,
    // Sem o cadastro do preço de cartão nos exemplos do Figma: um valor fixo
    // acima do preço à vista (e não um múltiplo, para não coincidir com os
    // valores usados nos testes de Reajuste em Lote).
    basePrice: pixPrice + 500,
    pixDiscountPercent: Math.round((500 / (pixPrice + 500)) * 10000) / 100,
    pixDiscountAmount: 500,
    costPrice,
    minStock: 0,
    description: null,
    imageUrl: '',
    ...(FIGMA_CODES[id] ?? { code: 'K7P2Q', barcode: null }),
    imageKey: '',
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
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
  'mouse-pad',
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
  const stock = createStockBackend(products);

  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      if (method === 'GET' && path === '/api/v1/products') {
        return Response.json(stored);
      }
      const stockResponse = stock.answer(method, path, init?.body);
      if (stockResponse) return stockResponse;
      const id = /^\/api\/v1\/products\/([^/]+)$/.exec(path)?.[1];
      if (method === 'PATCH' && id) {
        if (failPatchFor.includes(id)) {
          return Response.json(
            { message: 'Internal server error' },
            { status: 500 },
          );
        }
        // Como o backend: o preço base muda e o preço Pix sai dele, com o
        // desconto que o produto já tinha.
        const basePrice = Number((init!.body as FormData).get('basePrice'));
        stored = stored.map((item) =>
          item.id === id
            ? {
                ...item,
                basePrice,
                ...calculatePixPricing(basePrice, item.pixDiscountPercent),
              }
            : item,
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
        basePrice: (init!.body as FormData).get('basePrice'),
      }));

  return { spy, patchCalls };
}
