import type { PdvProduct } from '../../domain/sale/product.types.js';
import { requestBackend } from './backendApi.js';
import { EXAMPLE_PRODUCTS } from './provisional/exampleProducts.js';
import { getProvisionalCodes } from './provisional/productCodes.js';

// Produto como o GET /api/v1/products devolve (apps/backend, products). O
// caixa só usa o que a venda precisa: a foto não aparece aqui.
type BackendProduct = {
  id: string;
  name: string;
  category: string;
  /** Preço à vista (Pix/dinheiro), em centavos. */
  cashPrice: number;
  stockQuantity?: number;
  // Ainda não existem no backend; quando vierem, valem no lugar do provisório.
  sku?: string | null;
  barcode?: string | null;
};

function toPdvProduct(product: BackendProduct): PdvProduct {
  const provisional = getProvisionalCodes(product);
  return {
    id: product.id,
    name: product.name,
    sku: product.sku ?? provisional.sku,
    barcode:
      product.barcode === undefined ? provisional.barcode : product.barcode,
    detail: provisional.detail,
    priceInCents: product.cashPrice,
    stockQuantity:
      typeof product.stockQuantity === 'number' ? product.stockQuantity : null,
  };
}

/**
 * Produtos que o caixa vende: os do backend principal, com o id real que a
 * venda manda para o POST /api/v1/sales. Todos entram, mesmo os escondidos
 * do catálogo online, porque o balcão vende o que está na loja.
 *
 * PROVISÓRIO: sem o backend (fora do ar ou resposta inválida), o caixa
 * continua com os 6 produtos de exemplo do Figma. Uma venda com eles fica
 * pendente, porque o backend não conhece esses ids. Quando a pdv-local-api
 * tiver a cópia local do catálogo (GET /products), ela entra no lugar dos
 * exemplos e a pasta provisional/ pode ser apagada.
 */
export async function listProducts(): Promise<PdvProduct[]> {
  try {
    const response = await requestBackend('/api/v1/products');
    const products = (await response.json()) as unknown;
    return Array.isArray(products)
      ? (products as BackendProduct[]).map(toPdvProduct)
      : EXAMPLE_PRODUCTS;
  } catch {
    return EXAMPLE_PRODUCTS;
  }
}
