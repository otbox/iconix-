// PROVISÓRIO: o backend ainda não registra as buscas do catálogo, então não
// há ranking de "Mais buscados na semana". Por enquanto a seção mostra os
// primeiros produtos da lista. Trocar pela chamada ao endpoint de ranking
// (ex.: GET /api/v1/catalog/products/most-searched?limit=2) quando existir, e
// apagar este arquivo junto com a pasta placeholders/.
import type { CatalogProduct } from '../types.js';

export function getMostSearchedProducts(
  products: CatalogProduct[],
  count: number,
): CatalogProduct[] {
  return products.slice(0, count);
}
