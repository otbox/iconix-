import type { CatalogProduct } from './types.js';

// Tira acentos e diferença de maiúscula/minúscula, para "relogio" encontrar
// "Relógio" (o cliente no celular raramente digita acento), e junta espaços
// repetidos. O backend usa a mesma regra para gravar o termo buscado
// (normalizeForSearch em apps/backend/src/products/catalog-search.util.ts).
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterBySearchTerm(
  products: CatalogProduct[],
  searchTerm: string,
): CatalogProduct[] {
  const normalizedTerm = normalizeForSearch(searchTerm);
  if (!normalizedTerm) return products;

  return products.filter((product) =>
    normalizeForSearch(product.name).includes(normalizedTerm),
  );
}
