import type {
  Category,
  Subcategory,
} from '../../domain/category/category.types.js';
import type { PositionedCategory } from '../../domain/category/categoryOrder.js';
import { requestBackend } from './backendApi.js';

// Categorias de produto. O produto leva só o nome no campo `category`; o id
// serve para a gestão de categorias excluir a certa. A subcategoria vai no
// produto pelo id (`subcategoryId`).
const CATEGORIES_PATH = '/api/v1/categories';

interface CategoryResponse {
  id: string;
  name: string;
  subcategories?: Subcategory[];
}

function subcategoriesPath(categoryId: string, id?: string): string {
  const base = `${CATEGORIES_PATH}/${encodeURIComponent(categoryId)}/subcategories`;
  return id ? `${base}/${encodeURIComponent(id)}` : base;
}

function toSubcategory({ id, name }: Subcategory): Subcategory {
  return { id, name };
}

export async function fetchCategoryList(): Promise<Category[]> {
  const res = await requestBackend(CATEGORIES_PATH);
  const categories = (await res.json()) as CategoryResponse[];
  return categories.map(({ id, name, subcategories }) => ({
    id,
    name,
    subcategories: (subcategories ?? []).map(toSubcategory),
  }));
}

export async function fetchCategories(): Promise<string[]> {
  const categories = await fetchCategoryList();
  return categories.map((category) => category.name);
}

/** As categorias com a posição de exibição no catálogo, na ordem da API. */
export async function fetchPositionedCategories(): Promise<
  PositionedCategory[]
> {
  const res = await requestBackend(CATEGORIES_PATH);
  const categories = (await res.json()) as PositionedCategory[];
  return categories.map(({ id, name, position }) => ({
    id,
    name,
    position: position ?? null,
  }));
}

// Posição de exibição no catálogo (0 = primeira; null tira a posição).
export async function updateCategoryPosition(
  id: string,
  position: number | null,
): Promise<void> {
  await requestBackend(`${CATEGORIES_PATH}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ position }),
  });
}

/** Cria a categoria e devolve como ela ficou guardada (ainda sem subcategoria). */
export async function createCategoryRecord(name: string): Promise<Category> {
  const res = await requestBackend(CATEGORIES_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const { id, name: savedName } = (await res.json()) as CategoryResponse;
  return { id, name: savedName, subcategories: [] };
}

/** Cria a categoria e devolve o nome com que ela ficou guardada. */
export async function createCategory(name: string): Promise<string> {
  const created = await createCategoryRecord(name);
  return created.name;
}

// O backend recusa (409) a categoria que algum produto ainda usa.
export async function deleteCategory(id: string): Promise<void> {
  await requestBackend(`${CATEGORIES_PATH}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// O backend recusa (409) o nome repetido na mesma categoria.
export async function createSubcategory(
  categoryId: string,
  name: string,
): Promise<Subcategory> {
  const res = await requestBackend(subcategoriesPath(categoryId), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  return toSubcategory((await res.json()) as Subcategory);
}

export async function renameSubcategory(
  categoryId: string,
  id: string,
  name: string,
): Promise<Subcategory> {
  const res = await requestBackend(subcategoriesPath(categoryId, id), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  return toSubcategory((await res.json()) as Subcategory);
}

// O backend recusa (409) a subcategoria que algum produto ainda usa.
export async function deleteSubcategory(
  categoryId: string,
  id: string,
): Promise<void> {
  await requestBackend(subcategoriesPath(categoryId, id), {
    method: 'DELETE',
  });
}
