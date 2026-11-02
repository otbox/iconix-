// PROVISÓRIO: extras (marca, detalhe, promoção, mais vendido) dos produtos que
// não estão no Figma, iguais a cada carga para a tela não mudar ao recarregar.
// Apagar junto com a pasta provisional/ (ver figmaExamples.ts).
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';

/** Sem marca e sem promoção. */
export const DEFAULT_EXTRAS: ProductExtras = {
  brand: null,
  variant: null,
  originalPrice: null,
  isBestSeller: false,
};
