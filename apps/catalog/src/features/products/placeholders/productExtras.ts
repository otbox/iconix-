// PROVISÓRIO: dados do produto que o Figma mostra, mas que o backend ainda
// não manda (GET /api/v1/catalog/products só tem id, code, name, category,
// cashPrice, cardPrice, description e imageUrl). Os valores são de mentira,
// para o catálogo já ficar com a cara do Figma.
//
// Como apagar: quando o backend mandar um campo, ele entra no CatalogProduct
// (types.ts), getProductExtras passa a ler esse campo do produto e o exemplo
// correspondente sai de exampleProducts.ts. Quando todos chegarem, apague esta
// pasta e troque cada uso (marcado com "// Dado provisório") pela leitura
// direta do produto.
import type { CatalogProduct } from '../types.js';
import { findExampleProduct } from './exampleProducts.js';

// Substituído pelo estoque do produto (stockStatus ou stockQuantity).
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export type ProductExtras = {
  /** Coleção ou subcategoria ("Coleção Essencial"). Campo `collection`. */
  collection: string | null;
  stockStatus: StockStatus;
  /** Unidades em estoque; null quando não se sabe. Campo `stockQuantity`. */
  stockQuantity: number | null;
  /**
   * Preço "de" em centavos, só quando é maior que o cashPrice (produto em
   * promoção); senão null. Campo `originalPrice`.
   */
  originalPriceInCents: number | null;
  /** Destaques da página do produto. Campo `highlights`. */
  highlights: string[];
  /** Fotos do produto, a principal primeiro. Campo `images`. */
  gallery: string[];
};

function getDefaultExtras(product: CatalogProduct): ProductExtras {
  return {
    collection: null,
    stockStatus: 'in_stock',
    stockQuantity: null,
    originalPriceInCents: null,
    highlights: [],
    gallery: product.imageUrl ? [product.imageUrl] : [],
  };
}

// Única porta de entrada dos dados provisórios: os componentes nunca leem os
// exemplos direto. Os produtos do Figma (pelo nome) recebem os valores das
// telas; os demais, um padrão: em estoque, sem promoção e com a foto atual.
export function getProductExtras(product: CatalogProduct): ProductExtras {
  const defaults = getDefaultExtras(product);
  const example = findExampleProduct(product.name);
  if (!example) return defaults;

  const { originalPriceInCents, gallerySize, ...exampleExtras } = example;
  const { imageUrl } = product;
  return {
    ...defaults,
    ...exampleExtras,
    // O preço à vista é sempre o real. Um exemplo com preço "de" menor ou
    // igual a ele (o produto mudou de preço no ERP) não vira promoção.
    originalPriceInCents:
      originalPriceInCents && originalPriceInCents > product.cashPrice
        ? originalPriceInCents
        : null,
    gallery:
      imageUrl && gallerySize
        ? Array.from({ length: gallerySize }, () => imageUrl)
        : defaults.gallery,
  };
}
