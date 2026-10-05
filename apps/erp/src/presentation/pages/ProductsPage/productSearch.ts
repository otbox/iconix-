import type { Product } from '../../../domain/product/product.types.js';
import { toComparableText } from '../../../domain/text/comparableText.js';

// A busca da listagem procura no nome, na categoria e na descrição, como o
// campo promete. Ignora maiúsculas e acentos ("eletronicos" encontra
// "Eletrônicos"), o que ajuda principalmente quem digita no celular. Busca
// vazia aceita todos os produtos.
export function matchesProductSearch(product: Product, search: string) {
  const query = toComparableText(search.trim());
  if (!query) return true;

  return [product.name, product.category, product.description ?? ''].some(
    (text) => toComparableText(text).includes(query),
  );
}
