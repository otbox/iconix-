import { requestBackend } from './backendApi.js';

// Categorias de produto, guardadas e trocadas só pelo nome: é o nome que o
// produto leva no campo `category`.
const CATEGORIES_PATH = '/api/v1/categories';

interface CategoryResponse {
  id: string;
  name: string;
}

export async function fetchCategories(): Promise<string[]> {
  const res = await requestBackend(CATEGORIES_PATH);
  const categories = (await res.json()) as CategoryResponse[];
  return categories.map((category) => category.name);
}

/** Cria a categoria e devolve o nome com que ela ficou guardada. */
export async function createCategory(name: string): Promise<string> {
  const res = await requestBackend(CATEGORIES_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const created = (await res.json()) as CategoryResponse;
  return created.name;
}
