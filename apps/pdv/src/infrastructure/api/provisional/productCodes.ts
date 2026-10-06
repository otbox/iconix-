import type { PdvProduct } from '../../../domain/sale/product.types.js';
import { toComparableText } from '../../../domain/text/comparableText.js';
import { EXAMPLE_PRODUCTS } from './exampleProducts.js';

// PROVISÓRIO até o produto do backend ter `sku`, `barcode` (EAN-13) e o
// detalhe (marca ou variação). Como no ERP: o produto cadastrado com o nome
// de um dos 6 do Figma (sem diferença de acento, maiúscula ou espaço) usa o
// SKU, o EAN e o detalhe do exemplo; os outros ganham um SKU gerado, ficam
// sem EAN e mostram a categoria no lugar do detalhe.
// Para apagar: ler os campos do produto em productCatalogApi.ts e remover
// este arquivo junto com a pasta provisional/.

export type ProvisionalCodes = Pick<PdvProduct, 'sku' | 'barcode' | 'detail'>;

// Os nomes com que o mesmo produto aparece em outras telas do Figma (os
// apelidos do ERP, em apps/erp/.../provisional/figmaExamples.ts).
const OTHER_NAMES: Record<string, string[]> = {
  'TR-108': ['Tricô Acolhedor Tam M/G'],
  'EL-890': ['Caixinha de Som BT'],
  'AC-110': ['Relógio Minimalista Couro'],
};

function toNameKey(name: string): string {
  return toComparableText(name).replace(/\s+/g, ' ');
}

const EXAMPLES_BY_NAME = new Map(
  EXAMPLE_PRODUCTS.flatMap((product) =>
    [product.name, ...(OTHER_NAMES[product.sku] ?? [])].map(
      (name) => [toNameKey(name), product] as const,
    ),
  ),
);

const SKU_NUMBER_DIGITS = 3;

// Mesma regra do ERP e do catálogo, para o produto ter o mesmo código nos
// três apps: a sigla da categoria ("Eletrônicos" vira "EL")...
function getCategoryAcronym(category: string): string {
  const letters = toComparableText(category).replace(/[^a-z]/g, '');
  return letters.slice(0, 2).toUpperCase() || 'PR';
}

// ... e um número de 3 dígitos tirado do id (UUID).
function getSkuNumber(productId: string): string {
  const modulus = 10 ** SKU_NUMBER_DIGITS;
  let hash = 0;
  for (const character of productId) {
    hash = (hash * 31 + character.charCodeAt(0)) % modulus;
  }
  return String(hash).padStart(SKU_NUMBER_DIGITS, '0');
}

export function getProvisionalCodes(product: {
  id: string;
  name: string;
  category: string;
}): ProvisionalCodes {
  const example = EXAMPLES_BY_NAME.get(toNameKey(product.name));
  if (example) {
    return {
      sku: example.sku,
      barcode: example.barcode,
      detail: example.detail,
    };
  }
  return {
    sku: `${getCategoryAcronym(product.category)}-${getSkuNumber(product.id)}`,
    barcode: null,
    detail: product.category,
  };
}
