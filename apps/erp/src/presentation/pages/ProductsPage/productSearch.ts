import type { Product } from '../../../domain/product/product.types.js';
import { formatSku } from '../../../domain/product/productCodes.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import { toComparableText } from '../../../domain/text/comparableText.js';

// A busca da listagem procura no nome, na categoria e na descrição e, com os
// campos extras, também na marca, no detalhe, no SKU (com ou sem o "#") e no
// EAN, como o campo promete ("nome, código de barras (EAN), SKU ou tag").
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

  const texts = [product.name, product.category, product.description ?? ''];
  if (extras) {
    texts.push(
      extras.brand ?? '',
      extras.variant ?? '',
      // "#EL-012" contém "EL-012": as duas formas encontram o produto.
      formatSku(extras.sku),
      extras.barcode ?? '',
    );
  }
  return texts.some((text) => toComparableText(text).includes(query));
}
