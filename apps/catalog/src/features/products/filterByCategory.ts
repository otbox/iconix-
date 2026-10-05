import { sortCategories } from './placeholders/categoryOrder.js';
import type { CatalogProduct } from './types.js';

export function listCategories(products: CatalogProduct[]): string[] {
  const uniqueCategories = new Set(products.map(({ category }) => category));
  // Dado provisório: ordem do Figma até a API informar a ordem (#92).
  return sortCategories(uniqueCategories);
}

export function filterByCategory(
  products: CatalogProduct[],
  category: string | null,
): CatalogProduct[] {
  if (!category) return products;
  return products.filter((product) => product.category === category);
}
