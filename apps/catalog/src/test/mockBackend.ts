// Simula o backend nos testes, respondendo cada chamada pelo endereço: a
// vitrine busca os produtos, a ordem das categorias e o ranking de mais
// buscados ao mesmo tempo, então uma fila de respostas (mockResolvedValueOnce)
// dependeria da ordem das chamadas. Um Error no lugar da lista faz aquela
// chamada falhar (ex.: sem conexão).
import { vi } from 'vitest';
import type { CatalogProduct } from '../features/products/types.js';

type Reply<T> = T | Error;

export type BackendMock = {
  /** GET /api/v1/catalog/products. Padrão: catálogo vazio. */
  products?: Reply<CatalogProduct[]>;
  /** Nomes de GET /api/v1/categories, na ordem da API. Padrão: nenhuma. */
  categories?: Reply<string[]>;
  /** GET /api/v1/catalog/products/most-searched. Padrão: nenhum. */
  mostSearched?: Reply<CatalogProduct[]>;
  /** POST /api/v1/catalog/searches. Padrão: 204. */
  searches?: Reply<null>;
};

function reply(body: Reply<unknown>, status = 200): Promise<Response> {
  if (body instanceof Error) return Promise.reject(body);
  return Promise.resolve(
    status === 204
      ? new Response(null, { status })
      : new Response(JSON.stringify(body), { status }),
  );
}

function getPath(input: RequestInfo | URL): string {
  const url =
    typeof input === 'string' || input instanceof URL
      ? String(input)
      : input.url;
  return url.split('?')[0];
}

export function mockBackend(mock: BackendMock = {}) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation((input: RequestInfo | URL) => {
      const path = getPath(input);
      if (path.endsWith('/api/v1/catalog/products/most-searched')) {
        return reply(mock.mostSearched ?? []);
      }
      if (path.endsWith('/api/v1/catalog/products')) {
        return reply(mock.products ?? []);
      }
      if (path.endsWith('/api/v1/categories')) {
        const categories = mock.categories ?? [];
        return reply(
          categories instanceof Error
            ? categories
            : categories.map((name, position) => ({
                id: `category-${position}`,
                name,
                position,
              })),
        );
      }
      if (path.endsWith('/api/v1/catalog/searches')) {
        return reply(mock.searches ?? null, 204);
      }
      return Promise.reject(
        new Error(`Chamada inesperada ao backend: ${path}`),
      );
    });
}

type FetchSpy = ReturnType<typeof mockBackend>;

/** Termos enviados no POST /api/v1/catalog/searches, na ordem. */
export function getRecordedSearches(fetchSpy: FetchSpy): string[] {
  return fetchSpy.mock.calls
    .filter(
      ([input, init]) =>
        getPath(input).endsWith('/api/v1/catalog/searches') &&
        init?.method === 'POST',
    )
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { term: string }).term,
    );
}

/** Endereços (com a query) das chamadas feitas ao backend. */
export function getRequestedUrls(fetchSpy: FetchSpy): string[] {
  return fetchSpy.mock.calls.map(([input]) =>
    typeof input === 'string' || input instanceof URL
      ? String(input)
      : input.url,
  );
}
