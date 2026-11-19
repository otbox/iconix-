import type { CatalogProduct } from './types.js';

function compareAlphabetically(first: string, second: string): number {
  return first.localeCompare(second, 'pt-BR');
}

/**
 * Categorias dos produtos, cada uma uma vez. Seguem `categoryOrder` (a ordem
 * de GET /api/v1/categories); a que está nos produtos e não nessa lista vai
 * para o fim, em ordem alfabética. Sem a ordem (null: carregando ou falhou),
 * tudo em ordem alfabética.
 */
export function listCategories(
  products: CatalogProduct[],
  categoryOrder: readonly string[] | null,
): string[] {
  const productCategories = new Set(products.map(({ category }) => category));
  const ordered = (categoryOrder ?? []).filter((category) =>
    productCategories.has(category),
  );
  const orderedSet = new Set(ordered);
  const rest = [...productCategories]
    .filter((category) => !orderedSet.has(category))
    .sort(compareAlphabetically);
  return [...orderedSet, ...rest];
}

export function filterByCategory(
  products: CatalogProduct[],
  category: string | null,
): CatalogProduct[] {
  if (!category) return products;
  return products.filter((product) => product.category === category);
}

export type CategoryGroup = {
  category: string;
  products: CatalogProduct[];
};

// Um grupo por categoria, na mesma ordem dos chips da vitrine. Só entram as
// categorias que têm produto no catálogo, então nenhum grupo vem vazio.
export function groupByCategory(
  products: CatalogProduct[],
  categoryOrder: readonly string[] | null,
): CategoryGroup[] {
  return listCategories(products, categoryOrder).map((category) => ({
    category,
    products: filterByCategory(products, category),
  }));
}

/**
 * Subcategorias dos produtos de uma categoria, cada uma uma vez e em ordem
 * alfabética (a mesma de GET /api/v1/categories). Só entram as que têm
 * produto no catálogo: nenhuma subcategoria leva a uma lista vazia.
 */
export function listSubcategories(
  products: CatalogProduct[],
  category: string | null,
): string[] {
  if (!category) return [];
  const subcategories = new Set<string>();
  for (const product of products) {
    if (product.category === category && product.subcategory) {
      subcategories.add(product.subcategory);
    }
  }
  return [...subcategories].sort(compareAlphabetically);
}

// O nome da subcategoria é único dentro da categoria, então basta ele (o
// filtro por categoria vem antes).
export function filterBySubcategory(
  products: CatalogProduct[],
  subcategory: string | null,
): CatalogProduct[] {
  if (!subcategory) return products;
  return products.filter((product) => product.subcategory === subcategory);
}
