import type { Product } from './product.types.js';

/** O que as telas mostram no lugar do EAN quando o produto não tem. */
export const MISSING_BARCODE_LABEL = '—';

/** Código interno como as telas mostram: "Y5ZQC" vira "#Y5ZQC". */
export function formatCode(code: string): string {
  return `#${code}`;
}

export function formatBarcode(barcode: Product['barcode']): string {
  return barcode ?? MISSING_BARCODE_LABEL;
}
