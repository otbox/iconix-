import { hasGtinFormat, isValidGtin } from '../../../domain/product/gtin.js';
import { MAX_PRICE_CENTS, parsePriceToCents } from './priceInput.js';

export interface ProductFormValues {
  image: File | null;
  name: string;
  category: string; // vazio enquanto nenhuma foi escolhida
  cashPrice: string;
  cardPrice: string;
  costPrice: string;
  barcode: string;
}

// Campos conferidos antes do envio, na ordem em que aparecem na tela: o
// primeiro com erro recebe o foco.
export const PRODUCT_FORM_FIELDS = [
  'image',
  'name',
  'category',
  'cashPrice',
  'cardPrice',
  'costPrice',
  'barcode',
] as const;

export type ProductFormField = (typeof PRODUCT_FORM_FIELDS)[number];
export type ProductFormErrors = Partial<Record<ProductFormField, string>>;

export const MAX_PRICE_MESSAGE = `O preço máximo é R$ ${(
  MAX_PRICE_CENTS / 100
).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

// "-5" não chega a ser um preço para o conversor, mas a pessoa quis dizer um
// valor: o aviso explica o que falta em vez de dizer só "inválido".
function isNegative(value: string): boolean {
  return /^(?:R\$\s*)?-/.test(value.trim());
}

function validateCashPrice(value: string): string | undefined {
  if (!value.trim()) return 'Informe o preço à vista (Pix/dinheiro)';
  if (isNegative(value))
    return 'O preço à vista (Pix/dinheiro) precisa ser maior que zero';
  const cents = parsePriceToCents(value);
  if (cents === undefined)
    return 'Informe um preço à vista (Pix/dinheiro) válido, como 19,90';
  if (cents <= 0)
    return 'O preço à vista (Pix/dinheiro) precisa ser maior que zero';
  if (cents > MAX_PRICE_CENTS) return MAX_PRICE_MESSAGE;
  return undefined;
}

function validateCardPrice(value: string): string | undefined {
  if (!value.trim()) return 'Informe o preço no cartão';
  if (isNegative(value)) return 'O preço no cartão precisa ser maior que zero';
  const cents = parsePriceToCents(value);
  if (cents === undefined)
    return 'Informe um preço no cartão válido, como 21,90';
  if (cents <= 0) return 'O preço no cartão precisa ser maior que zero';
  if (cents > MAX_PRICE_CENTS) return MAX_PRICE_MESSAGE;
  return undefined;
}

// Opcional: vazio vale e é omitido no envio.
function validateCostPrice(value: string): string | undefined {
  if (!value.trim()) return undefined;
  if (isNegative(value)) return 'O preço de custo não pode ser negativo';
  const cents = parsePriceToCents(value);
  if (cents === undefined)
    return 'Informe um preço de custo válido, como 12,50';
  if (cents > MAX_PRICE_CENTS) return MAX_PRICE_MESSAGE;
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
    case 'cashPrice':
      return validateCashPrice(values.cashPrice);
    case 'cardPrice':
      return validateCardPrice(values.cardPrice);
    case 'costPrice':
      return validateCostPrice(values.costPrice);
    case 'barcode':
      return validateBarcode(values.barcode);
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
