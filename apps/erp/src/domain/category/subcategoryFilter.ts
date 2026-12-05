import type { Subcategory } from './category.types.js';

// O que os filtros de Produtos e Estoque precisam de cada produto.
interface ProductCategoryFields {
  category: string;
  subcategoryId: string | null;
  subcategory: string | null;
}

/**
 * As subcategorias que os produtos da categoria usam, em ordem alfabética:
 * são as opções do filtro, como as categorias saem dos próprios produtos.
 * Sem categoria escolhida, não há opções (o par é categoria + subcategoria).
 */
export function subcategoryOptionsOf(
  products: readonly ProductCategoryFields[],
  category: string,
): Subcategory[] {
  if (!category) return [];
  const byId = new Map<string, string>();
  for (const product of products) {
    if (
      product.category === category &&
      product.subcategoryId &&
      product.subcategory
    ) {
      byId.set(product.subcategoryId, product.subcategory);
    }
  }
  return Array.from(byId, ([id, name]) => ({ id, name })).sort((a, b) =>
    a.name.localeCompare(b.name, 'pt-BR'),
  );
}

/** Vazio é "Todas"; com a subcategoria, só os produtos do par. */
export function matchesCategoryFilter(
  product: ProductCategoryFields,
  category: string,
  subcategoryId: string,
): boolean {
  if (category && product.category !== category) return false;
  if (subcategoryId && product.subcategoryId !== subcategoryId) return false;
  return true;
}
