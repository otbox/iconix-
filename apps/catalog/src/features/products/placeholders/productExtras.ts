// PROVISÓRIO: dados do produto que o Figma mostra, mas que o backend ainda
// não manda (GET /api/v1/catalog/products só tem id, code, name, category,
// cashPrice, cardPrice, description e imageUrl). Sem o dado real, cada campo
// fica vazio e a tela simplesmente não mostra a parte dele: nada de promoção,
// coleção, destaques ou esgotado inventados.
//
// Como apagar: quando o backend mandar um campo, ele entra no CatalogProduct
// (types.ts) e getProductExtras passa a ler esse campo do produto. Quando
// todos chegarem, apague esta pasta e troque cada uso (marcado com "// Dado
// provisório") pela leitura direta do produto.
import type { CatalogProduct } from '../types.js';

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

// Única porta de entrada dos dados provisórios: os componentes nunca montam
// esses valores sozinhos. Todo produto fica em estoque (o backend só devolve
// os produtos à venda), sem coleção, sem promoção, sem destaques e com a foto
// atual como única foto da galeria.
export function getProductExtras(product: CatalogProduct): ProductExtras {
  return {
    collection: null,
    stockStatus: 'in_stock',
    stockQuantity: null,
    originalPriceInCents: null,
    highlights: [],
    gallery: product.imageUrl ? [product.imageUrl] : [],
  };
}
