import type { Product } from './product.types.js';

/**
 * Mais recentes primeiro. O GET /products não define a ordem: sem ordenar
 * aqui, um produto editado podia mudar de posição, e até de página, quando
 * a lista é buscada de novo. O id desempata produtos criados no mesmo
 * instante, para a ordem não variar entre uma busca e outra.
 */
export function sortNewestFirst(products: readonly Product[]): Product[] {
  return [...products].sort(
    (a, b) =>
      Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
      a.id.localeCompare(b.id),
  );
}
