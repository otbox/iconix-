// PROVISÓRIO: valores dos produtos que não estão no Figma, iguais a cada
// carga para a tela não mudar ao recarregar. Apagar junto com a pasta
// provisional/ (ver figmaExamples.ts).
import type { Product } from '../../../domain/product/product.types.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import { toComparableText } from '../../../domain/text/comparableText.js';

/** Estoque NORMAL, guardado no depósito e sem entrada registrada. */
export const DEFAULT_STOCK: Omit<StockItem, 'productId'> = {
  currentStock: 30,
  minStock: 10,
  idealStock: 40,
  unit: 'un',
  locationId: 'deposito',
  location: 'Depósito',
  sublocation: null,
  lastEntry: null,
};

const SKU_NUMBER_DIGITS = 3;

// Mesma regra do catálogo (apps/catalog, placeholders/productExtras.ts),
// para o produto ter o mesmo código nos dois apps: a sigla da categoria,
// "Eletrônicos" vira "EL"...
function getCategoryAcronym(category: string): string {
  const letters = toComparableText(category).replace(/[^a-z]/g, '');
  return letters.slice(0, 2).toUpperCase() || 'PR';
}

// ... e um número de 3 dígitos tirado do id, que é um UUID com letras.
function getSkuNumber(productId: string): string {
  const modulus = 10 ** SKU_NUMBER_DIGITS;
  let hash = 0;
  for (const character of productId) {
    hash = (hash * 31 + character.charCodeAt(0)) % modulus;
  }
  return String(hash).padStart(SKU_NUMBER_DIGITS, '0');
}

/** Sem marca, sem EAN (a tela mostra "—") e sem promoção. */
export function getDefaultExtras(
  product: Pick<Product, 'id' | 'category'>,
): ProductExtras {
  return {
    brand: null,
    variant: null,
    sku: `${getCategoryAcronym(product.category)}-${getSkuNumber(product.id)}`,
    barcode: null,
    originalPrice: null,
    isBestSeller: false,
  };
}
