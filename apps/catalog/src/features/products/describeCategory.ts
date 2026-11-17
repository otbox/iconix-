import type { CatalogProduct } from './types.js';

/** "Categoria • Coleção" do título do produto; sem coleção, só a categoria. */
export function describeCategory({
  category,
  collection,
}: Pick<CatalogProduct, 'category' | 'collection'>): string {
  return collection ? `${category} • ${collection}` : category;
}
