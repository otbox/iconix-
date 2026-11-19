// Mesma normalização do normalizeForSearch do catálogo
// (apps/catalog/src/features/products/searchProducts.ts): sem acento, em
// minúsculas e com os espaços colapsados. Assim "Relógio  Digital" e
// "relogio digital" contam como o mesmo termo e acham o mesmo produto.
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export type SearchTermCount = {
  term: string;
  count: number;
};

type RankableProduct = {
  name: string;
  createdAt: Date;
};

// PROVISÓRIO (a confirmar com o PO): uma busca conta para todo produto cujo
// nome normalizado contém o termo, o mesmo critério da busca da vitrine.
// Ordem: mais buscado primeiro; empate (inclusive os nunca buscados, que
// completam a lista) fica com o produto mais recente.
export function rankByMostSearched<T extends RankableProduct>(
  products: T[],
  termCounts: SearchTermCount[],
  limit: number,
): T[] {
  const scored = products.map((product) => {
    const normalizedName = normalizeForSearch(product.name);
    const searchCount = termCounts.reduce(
      (total, { term, count }) =>
        normalizedName.includes(term) ? total + count : total,
      0,
    );
    return { product, searchCount };
  });

  return scored
    .sort(
      (first, second) =>
        second.searchCount - first.searchCount ||
        second.product.createdAt.getTime() - first.product.createdAt.getTime(),
    )
    .slice(0, limit)
    .map(({ product }) => product);
}
