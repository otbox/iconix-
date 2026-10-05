import type { CatalogProduct } from './types.js';

// Tira acentos e diferença de maiúscula/minúscula, para "relogio" encontrar
// "Relógio" (o cliente no celular raramente digita acento).
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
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
