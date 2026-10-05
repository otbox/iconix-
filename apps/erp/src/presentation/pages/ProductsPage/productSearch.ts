import type { Product } from '../../../domain/product/product.types.js';

// Ignora maiúsculas e acentos: "eletronicos" encontra "Eletrônicos", o que
// ajuda principalmente quem digita no celular.
function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

// A busca da listagem procura no nome, na categoria e na descrição, como o
// campo promete. Busca vazia aceita todos os produtos.
export function matchesProductSearch(product: Product, search: string) {
  const query = normalize(search.trim());
  if (!query) return true;

  return [product.name, product.category, product.description ?? ''].some(
    (text) => normalize(text).includes(query),
  );
}
