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
