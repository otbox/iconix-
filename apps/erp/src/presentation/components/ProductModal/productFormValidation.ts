import { hasGtinFormat, isValidGtin } from '../../../domain/product/gtin.js';
import {
  BRAND_MAX_LENGTH,
  COLLECTION_MAX_LENGTH,
  HIGHLIGHT_MAX_LENGTH,
  HIGHLIGHTS_MAX_ITEMS,
  VARIANT_MAX_LENGTH,
} from '../../../domain/product/productLimits.js';
import {
  validatePricing,
  type PricingState,
} from '../PricingFields/pricingForm.js';

// Limite da coluna int do backend.
const MAX_STOCK_QUANTITY = 2_147_483_647;

export interface ProductFormValues {
  image: File | null;
  name: string;
  category: string; // vazio enquanto nenhuma foi escolhida
  /** Opcional; o campo já corta no limite, mas um texto colado pode passar. */
  brand: string;
  variant: string;
  collection: string;
  /** Uma linha por característica; as vazias não contam. */
  highlights: string[];
  /** Custo, markup, preço base e desconto do Pix: têm a validação própria. */
  pricing: PricingState;
  /** Só no cadastro; na edição fica vazio. */
  stockQuantity: string;
  /** No cadastro começa vazio; na edição, com o mínimo atual. */
  minStock: string;
  barcode: string;
}

// Campos conferidos antes do envio, na ordem em que aparecem na tela: o
// primeiro com erro recebe o foco.
export const PRODUCT_FORM_FIELDS = [
  'image',
  'name',
  'category',
  'brand',
  'variant',
  'costPrice',
  'markup',
  'basePrice',
  'pixDiscountPercent',
  'stockQuantity',
  'minStock',
  'barcode',
  'collection',
  'highlights',
  'isFeatured',
] as const;

export type ProductFormField = (typeof PRODUCT_FORM_FIELDS)[number];
export type ProductFormErrors = Partial<Record<ProductFormField, string>>;

// Opcional: vazio vale (o produto começa sem estoque, ou com mínimo 0).
function validateWholeNumber(
  value: string,
  message: string,
): string | undefined {
  const text = value.trim();
  if (!text) return undefined;
  if (!/^\d+$/.test(text) || Number(text) > MAX_STOCK_QUANTITY) return message;
  return undefined;
}

// Opcional: vazio vale (o produto fica sem código de barras). O formato vem
// antes do verificador para a mensagem dizer o que está errado.
function validateBarcode(value: string): string | undefined {
  const barcode = value.trim();
  if (!barcode) return undefined;
  if (!hasGtinFormat(barcode)) return 'Use só números: 8, 12, 13 ou 14 dígitos';
  if (!isValidGtin(barcode))
    return 'Código de barras inválido: confira os números';
  return undefined;
}

// Opcional: vazio vale (o produto fica sem o texto).
function validateMaxLength(
  value: string,
  maxLength: number,
): string | undefined {
  return value.trim().length > maxLength
    ? `Use até ${maxLength} caracteres`
    : undefined;
}

// O formulário já corta cada linha no limite e não deixa passar de 6, mas
// um texto colado pode passar do limite.
function validateHighlights(rows: readonly string[]): string | undefined {
  const filled = rows.map((row) => row.trim()).filter(Boolean);
  if (filled.length > HIGHLIGHTS_MAX_ITEMS)
    return `Use até ${HIGHLIGHTS_MAX_ITEMS} características`;
  if (filled.some((row) => row.length > HIGHLIGHT_MAX_LENGTH))
    return `Cada característica tem até ${HIGHLIGHT_MAX_LENGTH} caracteres`;
  return undefined;
}

/** Mensagem de erro de um campo, ou undefined quando o valor vale. */
export function validateProductField(
  field: ProductFormField,
  values: ProductFormValues,
): string | undefined {
  switch (field) {
    case 'image':
      return values.image ? undefined : 'Adicione uma foto do produto';
    case 'name':
      return values.name.trim() ? undefined : 'Informe o nome';
    case 'category':
      return values.category ? undefined : 'Escolha a categoria';
    case 'brand':
      return validateMaxLength(values.brand, BRAND_MAX_LENGTH);
    case 'variant':
      return validateMaxLength(values.variant, VARIANT_MAX_LENGTH);
    case 'collection':
      return validateMaxLength(values.collection, COLLECTION_MAX_LENGTH);
    case 'highlights':
      return validateHighlights(values.highlights);
    case 'costPrice':
    case 'markup':
    case 'basePrice':
    case 'pixDiscountPercent':
      return validatePricing(values.pricing)[field];
    case 'stockQuantity':
      return validateWholeNumber(
        values.stockQuantity,
        'Informe a quantidade inicial como número inteiro, como 12',
      );
    case 'minStock':
      return validateWholeNumber(
        values.minStock,
        'Informe o estoque mínimo como número inteiro, como 5',
      );
    case 'barcode':
      return validateBarcode(values.barcode);
    // Chave: ligada ou desligada, sempre vale. Só o servidor a recusa.
    case 'isFeatured':
      return undefined;
  }
}

// Na edição a foto é opcional: sem foto nova, fica a atual.
export function validateProductForm(
  values: ProductFormValues,
  { requireImage = true }: { requireImage?: boolean } = {},
): ProductFormErrors {
  const errors: ProductFormErrors = {};
  for (const field of PRODUCT_FORM_FIELDS) {
    if (field === 'image' && !requireImage) continue;
    const message = validateProductField(field, values);
    if (message) errors[field] = message;
  }
  return errors;
}
