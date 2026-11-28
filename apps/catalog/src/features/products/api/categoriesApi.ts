import { requestBackend } from '../../../services/backendApi.js';

export const CATEGORIES_PATH = '/api/v1/categories';

// Formato devolvido por GET /api/v1/categories (Category no backend). A lista
// já vem na ordem de exibição: posição definida no ERP e, depois, as sem
// posição em ordem alfabética.
type Category = {
  id: string;
  name: string;
  position: number | null;
};

/** Nomes das categorias cadastradas, na ordem de exibição da API. */
export async function fetchCategoryOrder(
  signal?: AbortSignal,
): Promise<string[]> {
  const response = await requestBackend(CATEGORIES_PATH, { signal });
  const categories = (await response.json()) as Category[];
  return categories.map(({ name }) => name);
}
