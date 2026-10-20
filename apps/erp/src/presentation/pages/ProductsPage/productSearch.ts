import type { Product } from '../../../domain/product/product.types.js';
import { formatCode } from '../../../domain/product/productCodes.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import { toComparableText } from '../../../domain/text/comparableText.js';

// A busca da listagem procura no nome, na categoria, na descrição, no código
// (com ou sem o "#") e no EAN e, com os campos extras, também na marca e no
// detalhe, como o campo promete ("nome, código, código de barras (EAN) ou
// tag").
// Ignora maiúsculas e acentos ("eletronicos" encontra "Eletrônicos"), o que
// ajuda principalmente quem digita no celular. Busca vazia aceita todos os
// produtos.
export function matchesProductSearch(
  product: Product,
  search: string,
  extras?: ProductExtras,
) {
  const query = toComparableText(search.trim());
  if (!query) return true;

  const texts = [
    product.name,
    product.category,
    product.description ?? '',
    // "#Y5ZQC" contém "Y5ZQC": as duas formas encontram o produto.
    formatCode(product.code),
    product.barcode ?? '',
  ];
  if (extras) texts.push(extras.brand ?? '', extras.variant ?? '');
  return texts.some((text) => toComparableText(text).includes(query));
}
