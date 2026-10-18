import { requestBackend } from '../../../services/backendApi.js';
import type { CatalogProduct } from '../types.js';

const CATALOG_PRODUCTS_PATH = '/api/v1/catalog/products';

export async function fetchCatalogProducts(
  signal?: AbortSignal,
): Promise<CatalogProduct[]> {
  const response = await requestBackend(CATALOG_PRODUCTS_PATH, { signal });
  return (await response.json()) as CatalogProduct[];
}
