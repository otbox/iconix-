import type { Product } from '../../../domain/product/product.types.js';
import { formatCode } from '../../../domain/product/productCodes.js';
import { toComparableText } from '../../../domain/text/comparableText.js';

// A busca da listagem procura no nome, na categoria, na descrição, no código
// (com ou sem o "#"), no EAN, na marca e no detalhe, como o campo promete
// ("nome, código, código de barras (EAN) ou tag").
// Ignora maiúsculas e acentos ("eletronicos" encontra "Eletrônicos"), o que
// ajuda principalmente quem digita no celular. Busca vazia aceita todos os
// produtos.
export function matchesProductSearch(product: Product, search: string) {
  const query = toComparableText(search.trim());
  if (!query) return true;

  const texts = [
    product.name,
    product.category,
    product.description ?? '',
    // "#Y5ZQC" contém "Y5ZQC": as duas formas encontram o produto.
    formatCode(product.code),
    product.barcode ?? '',
    product.brand ?? '',
    product.variant ?? '',
  ];
  return texts.some((text) => toComparableText(text).includes(query));
}
