import type { Product } from '../../domain/product/product.types.js';
import type { ProductExtras } from '../../domain/product/productExtras.types.js';
import { DEFAULT_EXTRAS } from './provisional/defaults.js';
import { findFigmaExample } from './provisional/figmaExamples.js';

// Marca, detalhe, preço "de" da promoção e Mais Vendido: campos que as
// telas Produtos & Preços e Gestão & Estoque mostram e que o produto do
// backend ainda não tem. O código interno e o EAN já são do produto
// (`code` e `barcode`).
//
// PROVISÓRIO até o backend mandar esses campos no produto. Contrato
// esperado: GET/POST/PATCH /api/v1/products com `brand`, `variant`,
// `originalPrice` (centavos) e `isBestSeller`, todos opcionais. Cada campo
// que o backend mandar já vale no lugar do provisório. Em marca, detalhe e
// preço "de", null também vale (o produto não tem); Mais Vendido deve vir
// sempre preenchido, e um null nele fica no provisório para as telas não
// quebrarem. Quando todos chegarem, apague getProvisionalExtras e leia o
// produto direto.
type ProductFromBackend = Product &
  Partial<Omit<ProductExtras, 'isBestSeller'>> & {
    isBestSeller?: boolean | null;
  };

// PROVISÓRIO: o exemplo do Figma pelo nome do produto, ou os padrões.
function getProvisionalExtras(product: Product): ProductExtras {
  return findFigmaExample(product.name)?.extras ?? DEFAULT_EXTRAS;
}

// Para os campos que podem ser null: só o que o backend não mandou
// (undefined) cai no provisório.
function sentOr<T>(sent: T | undefined, provisional: T): T {
  return sent === undefined ? provisional : sent;
}

/** Os campos extras do produto, prontos para as telas. */
export function getProductExtras(product: Product): ProductExtras {
  const sent = product as ProductFromBackend;
  const provisional = getProvisionalExtras(product);
  const originalPrice = sentOr(sent.originalPrice, provisional.originalPrice);

  return {
    brand: sentOr(sent.brand, provisional.brand),
    variant: sentOr(sent.variant, provisional.variant),
    // O preço à vista é sempre o real. Um preço "de" menor ou igual a ele
    // (o produto mudou de preço no ERP depois do exemplo) não é promoção.
    originalPrice:
      originalPrice !== null && originalPrice > product.cashPrice
        ? originalPrice
        : null,
    isBestSeller: sent.isBestSeller ?? provisional.isBestSeller,
  };
}
