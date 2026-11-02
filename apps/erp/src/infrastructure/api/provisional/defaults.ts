// PROVISÓRIO: extras (marca, detalhe, promoção, mais vendido) dos produtos que
// não estão no Figma, iguais a cada carga para a tela não mudar ao recarregar.
// Apagar junto com a pasta provisional/ (ver figmaExamples.ts).
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';

/**
 * Estoque NORMAL, sem local (não há local real para mostrar, #258) e sem
 * entrada registrada.
 */
export const DEFAULT_STOCK: Omit<StockItem, 'productId'> = {
  currentStock: 30,
  minStock: 10,
  idealStock: 40,
  unit: 'un',
  locationId: null,
  location: null,
  sublocation: null,
  lastEntry: null,
};

/** Sem marca e sem promoção. */
export const DEFAULT_EXTRAS: ProductExtras = {
  brand: null,
  variant: null,
  originalPrice: null,
  isBestSeller: false,
};
