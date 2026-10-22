// PROVISÓRIO: valores de todos os produtos enquanto o backend não manda os
// campos, iguais a cada carga para a tela não mudar ao recarregar. Apagar
// junto com a pasta provisional/ (ver stockExamples.ts).
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';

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

/** Sem marca e sem promoção. */
export const DEFAULT_EXTRAS: ProductExtras = {
  brand: null,
  variant: null,
  originalPrice: null,
  isBestSeller: false,
};
