// Limites dos campos do produto, os mesmos do backend
// (apps/backend/src/products/product-limits.ts). São decisões provisórias,
// a confirmar com o PO: mudando lá, mude aqui também.

/** Marca e detalhe (variação), em caracteres. */
export const BRAND_MAX_LENGTH = 60;
export const VARIANT_MAX_LENGTH = 60;

/** Coleção (texto livre), em caracteres. */
export const COLLECTION_MAX_LENGTH = 60;

/** Características: até 6 textos de até 80 caracteres cada. */
export const HIGHLIGHTS_MAX_ITEMS = 6;
export const HIGHLIGHT_MAX_LENGTH = 80;

/** Fotos do produto no total: a principal e até 4 adicionais. */
export const PRODUCT_IMAGES_MAX_TOTAL = 5;
