import { toComparableText } from '../text/comparableText.js';
import type { PdvProduct } from './product.types.js';

const MAX_RESULTS = 6;

// O operador costuma copiar o código como aparece na tela, com "#".
function toSearchTerm(text: string): string {
  return toComparableText(text).replace(/^#/, '');
}

function searchableText(product: PdvProduct): string {
  return toComparableText(
    `${product.name} ${product.code} ${product.barcode ?? ''}`,
  );
}

/**
 * Busca por nome, código ou EAN, sem diferenciar acentos. Com várias palavras,
 * o produto precisa ter todas, em qualquer ordem ("som bt" acha a Caixinha).
 */
export function searchProducts(
  products: PdvProduct[],
  query: string,
): PdvProduct[] {
  const words = toSearchTerm(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  return products
    .filter((product) => {
      const text = searchableText(product);
      return words.every((word) => text.includes(word));
    })
    .slice(0, MAX_RESULTS);
}

/**
 * Código completo: EAN (o que o leitor digita antes do Enter) ou código
 * interno. Serve para adicionar direto, sem escolher na lista.
 */
export function findProductByCode(
  products: PdvProduct[],
  code: string,
): PdvProduct | undefined {
  const term = toSearchTerm(code);
  if (term === '') return undefined;

  return products.find(
    (product) =>
      product.barcode === term || toComparableText(product.code) === term,
  );
}

/**
 * Texto com cara de leitura do leitor: só dígitos, do tamanho de um EAN-8 a
 * um GTIN-14. Sem o código exato, ele não pode cair no 1º resultado da busca:
 * um código parcial acharia outro produto pelo pedaço do EAN.
 */
export function looksLikeBarcode(text: string): boolean {
  return /^\d{8,14}$/.test(text.trim());
}
