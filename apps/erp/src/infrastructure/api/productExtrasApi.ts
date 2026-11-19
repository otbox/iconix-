import type { Product } from '../../domain/product/product.types.js';
import type { ProductExtras } from '../../domain/product/productExtras.types.js';
import { DEFAULT_EXTRAS } from './provisional/defaults.js';

// Mais Vendido: selo que as telas Produtos & Preços e Gestão & Estoque
// mostram e que o produto do backend ainda não tem. O código interno, o EAN,
// a marca, o detalhe e a promoção já são do produto (`code`, `barcode`,
// `brand`, `variant`, `originalPrice` e `promotion`).
//
// PROVISÓRIO até o backend mandar o campo no produto. Contrato esperado:
// GET/POST/PATCH /api/v1/products com `isBestSeller`, opcional. Se o backend
// mandar, ele já vale no lugar do provisório; um null fica no provisório para
// as telas não quebrarem. Quando chegar, apague DEFAULT_EXTRAS e leia o
// produto direto.
type ProductFromBackend = Product & { isBestSeller?: boolean | null };

/** Os campos extras do produto, prontos para as telas. */
export function getProductExtras(product: Product): ProductExtras {
  const sent = product as ProductFromBackend;
  // Nenhum produto herda exemplo do Figma pelo nome (#280).
  return {
    isBestSeller: sent.isBestSeller ?? DEFAULT_EXTRAS.isBestSeller,
  };
}
