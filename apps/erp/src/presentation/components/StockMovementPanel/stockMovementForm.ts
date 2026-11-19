import { describeExceedsStock } from '../../../application/stock/useStock.js';
import type { Product } from '../../../domain/product/product.types.js';
import { formatCode } from '../../../domain/product/productCodes.js';
import type {
  StockItem,
  StockMovementDirection,
  StockMovementInput,
  StockMovementType,
} from '../../../domain/stock/stock.types.js';
import {
  isOutflow,
  validateStockMovement,
} from '../../../domain/stock/stockRules.js';
import { toComparableText } from '../../../domain/text/comparableText.js';
import {
  validatePricing,
  type PricingState,
} from '../PricingFields/pricingForm.js';

// Regras e textos do painel Nova Entrada & Movimentação que não dependem de
// React: busca do produto pelo código, formatos da tela e conferência do
// formulário antes de gravar.

/**
 * Os tipos de operação que o painel registra. O inventário (contagem) não
 * tem mais cartão aqui, embora o histórico ainda possa trazer movimentações
 * desse tipo.
 */
export type PanelOperation = Exclude<StockMovementType, 'inventory'>;

/**
 * Ordem da grade, que também é a ordem das setas. Quebra e devolução para
 * o fornecedor são tipos próprios, e o ajuste soma ou tira (#180, telas da
 * UX na #176).
 */
export const OPERATIONS: readonly PanelOperation[] = [
  'purchase',
  'return',
  'supplier_return',
  'adjustment',
  'breakage',
];

export const OPERATION_LABELS: Record<PanelOperation, string> = {
  purchase: 'Compra',
  return: 'Devolução de cliente',
  supplier_return: 'Devolução p/ fornecedor',
  adjustment: 'Ajuste manual',
  breakage: 'Quebra / Avaria',
};

/** Sentido do ajuste manual, nos botões "Somar" e "Tirar". */
export const DIRECTION_LABELS: Record<StockMovementDirection, string> = {
  in: 'Somar',
  out: 'Tirar',
};

export function getQuantityLabel(
  operation: PanelOperation,
  direction: StockMovementDirection,
): string {
  return isOutflow(operation, direction)
    ? 'Quantidade a Remover'
    : 'Quantidade a Adicionar';
}

export const DATE_LABELS: Record<PanelOperation, string> = {
  purchase: 'Data de Entrada',
  return: 'Data de Entrada',
  supplier_return: 'Data da Devolução',
  adjustment: 'Data do Ajuste',
  breakage: 'Data da Quebra',
};

// Na saída, o custo é o da mercadoria que saiu.
export const TOTAL_COST_LABELS: Record<PanelOperation, string> = {
  purchase: 'Custo Total do Lote',
  return: 'Custo Total do Lote',
  supplier_return: 'Custo da Devolução',
  adjustment: 'Custo do Ajuste',
  breakage: 'Custo da Perda',
};

export const CONFIRM_LABELS: Record<PanelOperation, string> = {
  purchase: 'Confirmar Entrada',
  return: 'Confirmar Devolução',
  supplier_return: 'Confirmar Devolução',
  adjustment: 'Confirmar Ajuste',
  breakage: 'Confirmar Quebra',
};

/** O aviso que a página mostra depois de gravar. */
export const SAVED_MESSAGES: Record<PanelOperation, string> = {
  purchase: 'Entrada registrada',
  return: 'Devolução registrada',
  supplier_return: 'Devolução ao fornecedor registrada',
  adjustment: 'Ajuste registrado',
  breakage: 'Quebra registrada',
};

/** O que o painel entrega à página depois de gravar. */
export interface StockMovementSaved {
  /** O estoque do produto já com a movimentação. */
  item: StockItem;
  movement: StockMovementInput;
  /** O aviso para a página mostrar, como "Entrada registrada". */
  message: string;
}

/** Produto como o painel procura e mostra: o cadastro e o estoque. */
export interface PanelProduct {
  product: Product;
  /** Undefined enquanto o estoque carrega ou se o produto não tem estoque. */
  stock: StockItem | undefined;
}

const MAX_SUGGESTIONS = 6;

/**
 * O que o campo do código mostra com o produto escolhido, como no Figma:
 * "7891033481026 - Pilha AA Alcalina 4un". Sem EAN, vale o código.
 */
export function getProductCodeLabel({ product }: PanelProduct): string {
  return `${product.barcode ?? formatCode(product.code)} - ${product.name}`;
}

// O código aparece com "#" na tela; quem digita pode ou não colocar.
function toComparableCode(text: string): string {
  return toComparableText(text.trim().replace(/^#/, ''));
}

/** O produto cujo EAN ou código é exatamente o digitado (ou lido pelo leitor). */
export function findProductByExactCode(
  products: readonly PanelProduct[],
  code: string,
): PanelProduct | undefined {
  const wanted = toComparableCode(code);
  if (!wanted) return undefined;
  return products.find(
    ({ product }) =>
      product.barcode === wanted || toComparableCode(product.code) === wanted,
  );
}

// Quanto menor, mais acima na lista: o código exato, depois o começo do
// código ou do nome, e por último o texto em qualquer parte. -1 fica de fora.
function getMatchRank({ product }: PanelProduct, query: string): number {
  const name = toComparableText(product.name);
  const codes = [product.barcode ?? '', toComparableCode(product.code)];
  if (codes.includes(query)) return 0;
  if (codes.some((code) => code.startsWith(query))) return 1;
  if (name.startsWith(query)) return 2;
  if (name.includes(query) || codes.some((code) => code.includes(query))) {
    return 3;
  }
  return -1;
}

/** Sugestões do campo do código, pelo nome, pelo código interno ou pelo EAN. */
export function findProductsByCode(
  products: readonly PanelProduct[],
  query: string,
): PanelProduct[] {
  const wanted = toComparableCode(query);
  if (!wanted) return [];
  return products
    .map((candidate) => ({ candidate, rank: getMatchRank(candidate, wanted) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ candidate }) => candidate);
}

/** "04 un", como no resultado do Figma: dois dígitos até 9. */
export function formatUnits(quantity: number, unit: string): string {
  const digits = String(Math.abs(quantity)).padStart(2, '0');
  return `${quantity < 0 ? '−' : ''}${digits} ${unit}`;
}

/** Só os dígitos do campo de quantidade; vazio vira null. */
export function parseQuantity(text: string): number | null {
  return /^\d+$/.test(text) ? Number(text) : null;
}

/** "AAAA-MM-DD" do dia de hoje no fuso do navegador. */
export function getTodayKey(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Validade digitada como no Figma ("12/2026") no formato do contrato
 * ("2026-12"). Vazio é null (o campo é opcional); fora do formato, undefined.
 */
export function parseExpiry(text: string): string | null | undefined {
  const value = text.trim();
  if (!value) return null;
  const match = /^(\d{1,2})\/(\d{4})$/.exec(value);
  if (!match) return undefined;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return undefined;
  return `${match[2]}-${String(month).padStart(2, '0')}`;
}

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** "48,4%", com a vírgula do português (o Figma escreve "48.4%"). */
export function formatPercent(value: number): string {
  return `${percentFormatter.format(value)}%`;
}

/** Centavos sem o "R$", que o campo já mostra: "459,20". */
export function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Campos conferidos antes de gravar, na ordem da tela: o primeiro com erro
// recebe o foco.
export const MOVEMENT_FORM_FIELDS = [
  'product',
  'invoiceNumber',
  'date',
  'quantity',
  'costPrice',
  'markup',
  'basePrice',
  'pixDiscountPercent',
  'expiry',
] as const;

export type MovementFormField = (typeof MOVEMENT_FORM_FIELDS)[number];
export type MovementFormErrors = Partial<Record<MovementFormField, string>>;

export interface MovementFormValues {
  operation: PanelOperation;
  /** Só conta no ajuste manual. */
  direction?: StockMovementDirection;
  /** O estoque do produto escolhido; null sem produto. */
  stock: StockItem | null;
  invoiceNumber: string;
  date: string;
  today: string;
  quantityText: string;
  /** Custo, markup, preço base e desconto do Pix: têm a validação própria. */
  pricing: PricingState;
  expiryText: string;
}

// Número da NF-e: até 9 dígitos, com os zeros da frente ("004812").
const INVOICE_NUMBER = /^\d{1,9}$/;

function validateQuantity(values: MovementFormValues): string | undefined {
  const { operation, stock, direction } = values;
  const quantity = parseQuantity(values.quantityText);
  const problem = validateStockMovement(
    stock?.currentStock ?? 0,
    operation,
    quantity ?? Number.NaN,
    direction,
  );
  if (problem === 'invalidQuantity') {
    return 'Informe uma quantidade inteira maior que zero.';
  }
  // Sem produto, o aviso do produto já basta.
  if (problem === 'exceedsStock' && stock) {
    return describeExceedsStock(operation, stock);
  }
  return undefined;
}

/**
 * Confere o que o painel vai gravar: o produto, a quantidade e, na compra,
 * a NF. Fornecedor (texto livre, #258), lote e custo são opcionais; o custo, o
 * preço e o desconto do Pix, se vierem, precisam estar no formato.
 */
export function validateMovementForm(
  values: MovementFormValues,
): MovementFormErrors {
  const errors: MovementFormErrors = {};
  if (!values.stock) {
    errors.product =
      'Escolha o produto pelo código de barras, código interno ou nome.';
  }
  // A NF-e é opcional (quem compra costuma não ter nota); se vier, precisa
  // estar no formato.
  const invoiceNumber = values.invoiceNumber.trim();
  if (
    values.operation === 'purchase' &&
    invoiceNumber &&
    !INVOICE_NUMBER.test(invoiceNumber)
  ) {
    errors.invoiceNumber = 'Use só os números da NF-e, até 9 dígitos.';
  }
  if (!values.date) {
    errors.date = 'Informe a data.';
  } else if (values.date > values.today) {
    errors.date = 'A data não pode ser depois de hoje.';
  }
  errors.quantity = validateQuantity(values);
  // O custo vale em toda operação; o preço e o desconto do Pix, só na compra,
  // que é quando o painel reprecifica o produto.
  const pricingErrors = validatePricing(values.pricing);
  errors.costPrice = pricingErrors.costPrice;
  if (values.operation === 'purchase') {
    errors.markup = pricingErrors.markup;
    errors.basePrice = pricingErrors.basePrice;
    errors.pixDiscountPercent = pricingErrors.pixDiscountPercent;
  }
  if (parseExpiry(values.expiryText) === undefined) {
    errors.expiry = 'Informe a validade como mês/ano, por exemplo 12/2026.';
  }
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  ) as MovementFormErrors;
}
