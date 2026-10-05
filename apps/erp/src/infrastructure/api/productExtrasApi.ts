import type { Product } from '../../domain/product/product.types.js';
import type {
  PriceHistoryEntry,
  ProductExtras,
} from '../../domain/product/productExtras.types.js';
import { requestBackend } from './backendApi.js';
import { isUnknownRoute } from './missingRoute.js';
import { getDefaultExtras } from './provisional/defaults.js';
import { resolveExampleDate } from './provisional/exampleDates.js';
import { findFigmaExample } from './provisional/figmaExamples.js';

// Marca, detalhe, SKU, EAN, preço "de" da promoção e Mais Vendido: campos
// que as telas Produtos & Preços e Gestão & Estoque mostram e que o produto
// do backend ainda não tem.
//
// PROVISÓRIO até o backend mandar esses campos no produto. Contrato
// esperado: GET/POST/PATCH /api/v1/products com `brand`, `variant`, `sku`,
// `barcode` (EAN-13), `originalPrice` (centavos) e `isBestSeller`, todos
// opcionais. Cada campo que o backend mandar já vale no lugar do provisório.
// Em marca, detalhe, EAN e preço "de", null também vale (o produto não tem);
// SKU e Mais Vendido devem vir sempre preenchidos, e um null neles (SKU novo
// ainda vazio nos produtos antigos, por exemplo) fica no provisório para as
// telas não quebrarem. Quando todos chegarem, apague getProvisionalExtras e
// leia o produto direto.
type ProductFromBackend = Product &
  Partial<Omit<ProductExtras, 'sku' | 'isBestSeller'>> & {
    sku?: string | null;
    isBestSeller?: boolean | null;
  };

// PROVISÓRIO: o exemplo do Figma pelo nome do produto, ou os padrões.
function getProvisionalExtras(product: Product): ProductExtras {
  return findFigmaExample(product.name)?.extras ?? getDefaultExtras(product);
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
    sku: sent.sku ?? provisional.sku,
    barcode: sentOr(sent.barcode, provisional.barcode),
    // O preço de venda é sempre o real. Um preço "de" menor ou igual a ele
    // (o produto mudou de preço no ERP depois do exemplo) não é promoção.
    originalPrice:
      originalPrice !== null && originalPrice > product.sellingPrice
        ? originalPrice
        : null,
    isBestSeller: sent.isBestSeller ?? provisional.isBestSeller,
  };
}

// Histórico de preço.
//
// PROVISÓRIO até o backend ter a rota. Contrato esperado:
// GET /api/v1/products/:id/price-history devolve
// [{ sellingPrice, costPrice?, changedAt }], com os preços em centavos e a
// data em ISO 8601. Enquanto ela não existe (404 "Cannot GET ..." do
// NestJS), o histórico é o do exemplo
// do Figma mais o preço atual, que é o real. Quando a rota existir, o 404
// deixa de acontecer e buildProvisionalPriceHistory pode ser apagado.
interface PriceHistoryResponse {
  sellingPrice: number;
  costPrice?: number | null;
  changedAt: string;
}

function buildProvisionalPriceHistory(
  product: Product,
  now: Date,
): PriceHistoryEntry[] {
  const current: PriceHistoryEntry = {
    sellingPrice: product.sellingPrice,
    costPrice: product.costPrice,
    changedAt: product.updatedAt,
  };
  // Só os preços do exemplo anteriores ao atual: o histórico não pode
  // terminar num preço que não é o de hoje.
  const previous = (findFigmaExample(product.name)?.priceHistory ?? [])
    .map((entry) => ({
      sellingPrice: entry.sellingPrice,
      costPrice: entry.costPrice,
      changedAt: resolveExampleDate(entry.date, now),
    }))
    .filter(
      (entry) => Date.parse(entry.changedAt) < Date.parse(current.changedAt),
    );
  return [...previous, current];
}

function sortOldestFirst(entries: PriceHistoryEntry[]): PriceHistoryEntry[] {
  return [...entries].sort(
    (a, b) => Date.parse(a.changedAt) - Date.parse(b.changedAt),
  );
}

/** Preços que o produto já teve, do mais antigo ao atual. */
export async function fetchPriceHistory(
  product: Product,
): Promise<PriceHistoryEntry[]> {
  try {
    const res = await requestBackend(
      `/api/v1/products/${product.id}/price-history`,
    );
    const entries = (await res.json()) as PriceHistoryResponse[];
    return sortOldestFirst(
      entries.map((entry) => ({
        sellingPrice: entry.sellingPrice,
        costPrice: entry.costPrice ?? null,
        changedAt: entry.changedAt,
      })),
    );
  } catch (err) {
    // Produto excluído também dá 404, mas esse continua sendo erro.
    if (isUnknownRoute(err)) {
      return sortOldestFirst(buildProvisionalPriceHistory(product, new Date()));
    }
    throw err;
  }
}
