import type { Product } from '../../domain/product/product.types.js';
import type {
  PriceHistoryEntry,
  ProductExtras,
} from '../../domain/product/productExtras.types.js';
import { requestBackend } from './backendApi.js';
import { isUnknownRoute } from './missingRoute.js';
import { DEFAULT_EXTRAS } from './provisional/defaults.js';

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
// quebrarem. Quando todos chegarem, apague DEFAULT_EXTRAS e leia o produto
// direto.
type ProductFromBackend = Product &
  Partial<Omit<ProductExtras, 'isBestSeller'>> & {
    isBestSeller?: boolean | null;
  };

// Para os campos que podem ser null: só o que o backend não mandou
// (undefined) cai no provisório, que é "sem marca, sem promoção e sem Mais
// Vendido" para todo produto. Nenhum produto herda exemplo do Figma pelo
// nome (#280).
function sentOr<T>(sent: T | undefined, provisional: T): T {
  return sent === undefined ? provisional : sent;
}

/** Os campos extras do produto, prontos para as telas. */
export function getProductExtras(product: Product): ProductExtras {
  const sent = product as ProductFromBackend;
  const provisional = DEFAULT_EXTRAS;
  const originalPrice = sentOr(sent.originalPrice, provisional.originalPrice);

  return {
    brand: sentOr(sent.brand, provisional.brand),
    variant: sentOr(sent.variant, provisional.variant),
    // O preço à vista é sempre o real. Um preço "de" menor ou igual a ele
    // não é promoção.
    originalPrice:
      originalPrice !== null && originalPrice > product.cashPrice
        ? originalPrice
        : null,
    isBestSeller: sent.isBestSeller ?? provisional.isBestSeller,
  };
}

// Histórico de preço.
//
// PROVISÓRIO até o backend ter a rota. Contrato esperado:
// GET /api/v1/products/:id/price-history devolve
// [{ cashPrice, costPrice?, changedAt }], com os preços em centavos e a
// data em ISO 8601. Enquanto ela não existe (404 "Cannot GET ..." do
// NestJS), o histórico é só o preço atual, que é o real: sem a rota não há
// preço anterior verdadeiro para mostrar. Quando a rota existir, o 404
// deixa de acontecer e buildProvisionalPriceHistory pode ser apagado.
interface PriceHistoryResponse {
  cashPrice: number;
  costPrice?: number | null;
  changedAt: string;
}

function buildProvisionalPriceHistory(product: Product): PriceHistoryEntry[] {
  return [
    {
      cashPrice: product.cashPrice,
      costPrice: product.costPrice,
      changedAt: product.updatedAt,
    },
  ];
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
        cashPrice: entry.cashPrice,
        costPrice: entry.costPrice ?? null,
        changedAt: entry.changedAt,
      })),
    );
  } catch (err) {
    // Produto excluído também dá 404, mas esse continua sendo erro.
    if (isUnknownRoute(err)) {
      return buildProvisionalPriceHistory(product);
    }
    throw err;
  }
}
