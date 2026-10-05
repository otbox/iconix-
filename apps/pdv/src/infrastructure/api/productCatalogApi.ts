import type { PdvProduct } from '../../domain/sale/product.types.js';
import { EXAMPLE_PRODUCTS } from './provisional/exampleProducts.js';

// PROVISÓRIO: a pdv-local-api ainda não tem produtos. Quando ela tiver
// GET /products (id, name, sku, barcode, variant e sellingPrice em centavos,
// só os ativos), esta função passa a usar requestLocalApi('/products') e a
// converter a resposta para PdvProduct; a tela não muda. Até lá, o caixa vende
// os 6 produtos de exemplo do Figma.
export async function listProducts(): Promise<PdvProduct[]> {
  return EXAMPLE_PRODUCTS;
}
