// PROVISÓRIO: exemplos fixos dos produtos que aparecem nas telas do Figma,
// para o catálogo mostrar promoção, coleção, esgotado e destaques antes de o
// backend ter esses campos. Só valem para produtos cadastrados no ERP com o
// mesmo nome (sem diferença de acento ou maiúscula). Apagar junto com a pasta
// placeholders/ (ver productExtras.ts).
import { normalizeForSearch } from '../searchProducts.js';
import type { ProductExtras } from './productExtras.js';

type ExampleProduct = Partial<Omit<ProductExtras, 'gallery'>> & {
  /**
   * Quantas vezes a foto atual aparece na galeria. O ERP só aceita uma foto
   * por produto; repetir a mesma é o jeito de mostrar as miniaturas do Figma.
   */
  gallerySize?: number;
};

// A chave é o nome sem acento e em minúsculas. Map, e não objeto, para um
// produto chamado "constructor" não achar o que o objeto herda.
const EXAMPLE_PRODUCTS = new Map<string, ExampleProduct>([
  // "Detalhe do Produto: Relógio Simples"
  [
    'relogio simples',
    { referenceCode: 'RL-065', collection: 'Coleção Essencial' },
  ],
  // "Detalhe: Caixinha de Som BT (Promoção)" e "Eletrônicos Filtrados"
  [
    'caixinha de som bt',
    {
      referenceCode: 'EL-099',
      originalPriceInCents: 11990,
      highlights: [
        'Conexão Bluetooth 5.0 estável',
        'Bateria durável com até 8 horas de uso',
        "Resistente a respingos d'água",
      ],
      gallerySize: 3,
    },
  ],
  // "Catálogo de Produtos": promoção de R$ 49,90 por R$ 39,90
  ['carregador rapido', { originalPriceInCents: 4990 }],
  // "Produto Indisponível: Casaco de Lã"
  [
    'casaco de la',
    {
      referenceCode: 'LJ-4491',
      collection: 'Vestuário Unissex',
      stockStatus: 'out_of_stock',
      stockQuantity: 0,
    },
  ],
  // Sugestão da mesma tela, com o selo "Últimas 2 un."
  ['sueter trico grafite', { stockStatus: 'low_stock', stockQuantity: 2 }],
]);

export function findExampleProduct(
  productName: string,
): ExampleProduct | undefined {
  return EXAMPLE_PRODUCTS.get(normalizeForSearch(productName));
}
