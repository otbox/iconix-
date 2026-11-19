// PROVISÓRIO: valores de todos os produtos enquanto o backend não manda os
// campos, iguais a cada carga para a tela não mudar ao recarregar. Apagar
// junto com a pasta provisional/ (ver productExtrasApi.ts).
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';

/** Sem marca e sem promoção. */
export const DEFAULT_EXTRAS: ProductExtras = {
  brand: null,
  variant: null,
  originalPrice: null,
  isBestSeller: false,
};
