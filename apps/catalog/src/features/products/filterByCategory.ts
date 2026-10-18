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

export type CategoryGroup = {
  category: string;
  products: CatalogProduct[];
};

// Um grupo por categoria, na mesma ordem dos chips da vitrine. Só entram as
// categorias que têm produto no catálogo, então nenhum grupo vem vazio.
export function groupByCategory(products: CatalogProduct[]): CategoryGroup[] {
  return listCategories(products).map((category) => ({
    category,
    products: filterByCategory(products, category),
  }));
}
