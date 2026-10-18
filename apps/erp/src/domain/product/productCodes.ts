import type { ProductExtras } from './productExtras.types.js';

/** O que as telas mostram no lugar do EAN quando o produto não tem. */
export const MISSING_BARCODE_LABEL = '—';

/** SKU como as telas mostram: "EL-012" vira "#EL-012". */
export function formatSku(sku: string): string {
  return `#${sku}`;
}

export function formatBarcode(barcode: ProductExtras['barcode']): string {
  return barcode ?? MISSING_BARCODE_LABEL;
}
