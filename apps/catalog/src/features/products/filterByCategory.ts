import type { CatalogProduct } from './types.js';

export function listCategories(products: CatalogProduct[]): string[] {
  const uniqueCategories = new Set(products.map(({ category }) => category));
  return [...uniqueCategories].sort((first, second) =>
    first.localeCompare(second, 'pt-BR'),
  );
}

export function filterByCategory(
  products: CatalogProduct[],
  category: string | null,
): CatalogProduct[] {
  if (!category) return products;
  return products.filter((product) => product.category === category);
}
