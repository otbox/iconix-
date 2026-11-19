import { requestBackend } from '../../../services/backendApi.js';
import type { CatalogProduct } from '../types.js';

export const CATALOG_PRODUCTS_PATH = '/api/v1/catalog/products';
export const MOST_SEARCHED_PRODUCTS_PATH = `${CATALOG_PRODUCTS_PATH}/most-searched`;

export async function fetchCatalogProducts(
  signal?: AbortSignal,
): Promise<CatalogProduct[]> {
  const response = await requestBackend(CATALOG_PRODUCTS_PATH, { signal });
  return (await response.json()) as CatalogProduct[];
}

// Ranking da semana, já na ordem certa (do mais para o menos buscado). O
// backend completa com outros produtos ativos quando faltam buscas.
export async function fetchMostSearchedProducts(
  limit: number,
  signal?: AbortSignal,
): Promise<CatalogProduct[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  const response = await requestBackend(
    `${MOST_SEARCHED_PRODUCTS_PATH}?${params}`,
    { signal },
  );
  return (await response.json()) as CatalogProduct[];
}
