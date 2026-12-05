// Limites dos campos do produto que o PO ainda vai confirmar (decisões
// provisórias da #158, #164 e #163). Ficam juntos para a troca ser num lugar
// só; o ERP repete os mesmos números no formulário.

/** Marca e detalhe (variação), em caracteres. */
export const PRODUCT_BRAND_MAX_LENGTH = 60;
export const PRODUCT_VARIANT_MAX_LENGTH = 60;

/** Coleção (texto livre), em caracteres. */
export const PRODUCT_COLLECTION_MAX_LENGTH = 60;

/** Características: até 6 textos de até 80 caracteres cada. */
export const PRODUCT_HIGHLIGHTS_MAX_ITEMS = 6;
export const PRODUCT_HIGHLIGHT_MAX_LENGTH = 80;

/** Fotos do produto no total: a principal e até 4 adicionais. */
export const PRODUCT_IMAGES_MAX_TOTAL = 5;
