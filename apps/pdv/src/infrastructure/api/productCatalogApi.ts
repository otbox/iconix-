import type { PdvProduct } from '../../domain/sale/product.types.js';
import { requestBackend } from './backendApi.js';
import { EXAMPLE_PRODUCTS } from './provisional/exampleProducts.js';
import { getProvisionalDetail } from './provisional/productDetail.js';

// Produto como o GET /api/v1/products devolve (apps/backend, products). O
// caixa só usa o que a venda precisa: a foto não aparece aqui.
type BackendProduct = {
  id: string;
  name: string;
  category: string;
  /** Preço no Pix/dinheiro, com o desconto já aplicado, em centavos. */
  pixPrice: number;
  /** Preço base, que o cartão paga, em centavos. */
  basePrice?: number;
  stockQuantity?: number;
  /** Código interno, gerado pelo backend. */
  code: string;
  /** EAN cadastrado no ERP; null quando o produto não tem. */
  barcode: string | null;
};

function toPdvProduct(product: BackendProduct): PdvProduct {
  return {
    id: product.id,
    name: product.name,
    code: product.code,
    barcode: product.barcode,
    detail: getProvisionalDetail(product),
    priceInCents: product.pixPrice,
    // Sem o preço base (backend antigo), o cartão paga o mesmo do Pix.
    cardPriceInCents:
      typeof product.basePrice === 'number'
        ? product.basePrice
        : product.pixPrice,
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
