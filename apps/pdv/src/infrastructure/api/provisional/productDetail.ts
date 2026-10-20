import { toComparableText } from '../../../domain/text/comparableText.js';
import { EXAMPLE_PRODUCTS } from './exampleProducts.js';

// PROVISÓRIO até o produto do backend ter o detalhe (marca ou variação).
// Como no ERP: o produto cadastrado com o nome de um dos 6 do Figma (sem
// diferença de acento, maiúscula ou espaço) usa o detalhe do exemplo; os
// outros mostram a categoria no lugar dele. O código e o EAN já vêm do
// backend.
// Para apagar: ler o campo do produto em productCatalogApi.ts e remover
// este arquivo junto com a pasta provisional/.

// Os nomes com que o mesmo produto aparece em outras telas do Figma (os
// apelidos do ERP, em apps/erp/.../provisional/figmaExamples.ts), pelo
// código do exemplo.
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
    [product.name, ...(OTHER_NAMES[product.code] ?? [])].map(
      (name) => [toNameKey(name), product] as const,
    ),
  ),
);

export function getProvisionalDetail(product: {
  name: string;
  category: string;
}): string {
  return (
    EXAMPLES_BY_NAME.get(toNameKey(product.name))?.detail ?? product.category
  );
}
