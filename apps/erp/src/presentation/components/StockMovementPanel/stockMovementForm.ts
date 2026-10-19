import type { Product } from '../../../domain/product/product.types.js';
import { formatSku } from '../../../domain/product/productCodes.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import { describeExceedsStock } from '../../../application/stock/useStock.js';
import type {
  StockItem,
  StockMovementDirection,
  StockMovementInput,
  StockMovementType,
} from '../../../domain/stock/stock.types.js';
import {
  getMovementDirection,
  validateStockMovement,
} from '../../../domain/stock/stockRules.js';
import { toComparableText } from '../../../domain/text/comparableText.js';
import {
  MAX_PRICE_CENTS,
  parsePriceToCents,
} from '../ProductModal/priceInput.js';

// Regras e textos do painel Nova Entrada & Movimentação que não dependem de
// React: busca do produto pelo código, formatos da tela e conferência do
// formulário antes de gravar.

/** As duas abas do painel. */
export type StockPanelTab = 'entry' | 'adjustment';

// A aba é o grupo da operação: compra e devolução entram pela nota ou pelo
// balcão ("Entrada por NF/Compra"); ajuste, quebra e inventário corrigem
// ("Ajuste Manual / Balanço"). Escolher na grade uma operação do outro grupo
// troca a aba junto.
export const OPERATION_TAB: Record<StockMovementType, StockPanelTab> = {
  purchase: 'entry',
  return: 'entry',
  adjustment: 'adjustment',
  breakage: 'adjustment',
  inventory: 'adjustment',
};

/** A operação que cada aba marca ao ser aberta. */
export const TAB_DEFAULT_OPERATION: Record<StockPanelTab, StockMovementType> = {
  entry: 'purchase',
  adjustment: 'adjustment',
};

/**
 * Grade 2×2 da aba de entrada, como no painel do v2 do Figma; também é a
 * ordem das setas. "Ajuste / Quebra" e "Inventário Geral" levam à aba de
 * ajuste.
 */
export const OPERATIONS: readonly StockMovementType[] = [
  'purchase',
  'return',
  'adjustment',
  'inventory',
];

/**
 * "Natureza da Operação / Tipo de Ajuste" da aba de ajuste, como na tela de
 * ajuste do v2 do Figma: a quebra é um tipo próprio, separado do ajuste.
 */
export const ADJUSTMENT_NATURES: readonly StockMovementType[] = [
  'adjustment',
  'breakage',
  'inventory',
];

export const OPERATION_LABELS: Record<StockMovementType, string> = {
  purchase: 'Compra com NF-e',
  return: 'Devolução',
  adjustment: 'Ajuste / Quebra',
  breakage: 'Quebra / Avaria',
  inventory: 'Inventário Geral',
};

export const NATURE_LABELS: Record<StockMovementType, string> = {
  ...OPERATION_LABELS,
  adjustment: 'Ajuste manual',
  inventory: 'Inventário (Balanço)',
};

/** A regra de cada natureza, embaixo do nome, como no v2 do Figma. */
export const NATURE_DESCRIPTIONS: Partial<Record<StockMovementType, string>> = {
  adjustment: 'Adição ou baixa pontual do saldo atual.',
  breakage: 'Subtração imediata por dano ou validade.',
  inventory: 'A contagem física substitui o total do sistema.',
};

/** Tipos que pedem o sentido: a devolução e o ajuste manual. */
export type DirectedOperation = Extract<
  StockMovementType,
  'return' | 'adjustment'
>;

export function isDirectedOperation(
  operation: StockMovementType,
): operation is DirectedOperation {
  return operation === 'return' || operation === 'adjustment';
}

/** Nome do grupo do sentido e das duas opções, na ordem da tela. */
export const DIRECTION_CHOICES: Record<
  DirectedOperation,
  {
    legend: string;
    options: readonly { value: StockMovementDirection; label: string }[];
  }
> = {
  return: {
    legend: 'Origem da devolução',
    options: [
      { value: 'in', label: 'Devolução de cliente' },
      { value: 'out', label: 'Devolução para fornecedor' },
    ],
  },
  adjustment: {
    legend: 'Sentido do ajuste',
    options: [
      { value: 'out', label: 'Retirar' },
      { value: 'in', label: 'Adicionar' },
    ],
  },
};

/** "Quantidade a Adicionar", "a Remover" ou "Contada", pelo sentido. */
export function getQuantityLabel(
  operation: StockMovementType,
  direction: StockMovementDirection | null,
): string {
  const sense = getMovementDirection(operation, direction);
  if (sense === null) return 'Quantidade Contada';
  return sense === 'in' ? 'Quantidade a Adicionar' : 'Quantidade a Remover';
}

export const DATE_LABELS: Record<StockMovementType, string> = {
  purchase: 'Data de Entrada',
  return: 'Data da Devolução',
  adjustment: 'Data do Ajuste',
  breakage: 'Data da Quebra',
  inventory: 'Data da Contagem',
};

// No ajuste, o custo é o da mercadoria que entrou ou saiu; na quebra, o da
// perda; no inventário, o da diferença entre o contado e o que o sistema
// tinha.
export const TOTAL_COST_LABELS: Record<StockMovementType, string> = {
  purchase: 'Custo Total do Lote',
  return: 'Custo Total do Lote',
  adjustment: 'Custo do Ajuste',
  breakage: 'Custo da Perda',
  inventory: 'Custo da Diferença',
};

export const CONFIRM_LABELS: Record<StockPanelTab, string> = {
  entry: 'Confirmar Entrada',
  adjustment: 'Confirmar Ajuste',
};

/** O aviso que a página mostra depois de gravar. */
export const SAVED_MESSAGES: Record<StockMovementType, string> = {
  purchase: 'Entrada registrada',
  return: 'Devolução registrada',
  adjustment: 'Ajuste registrado',
  breakage: 'Quebra registrada',
  inventory: 'Inventário registrado',
};

// Motivos comuns, sugeridos no campo; a pessoa pode escrever outro.
const REASON_SUGGESTIONS = {
  customerReturn: ['Cliente desistiu da compra', 'Troca', 'Defeito'],
  supplierReturn: ['Produto com defeito', 'Validade próxima', 'Pedido errado'],
  adjustment: [
    'Conferência de prateleira',
    'Uso interno',
    'Furto ou perda',
    'Erro de lançamento',
  ],
  breakage: [
    'Embalagem violada',
    'Produto vencido',
    'Avaria no transporte',
    'Queda no salão',
  ],
  inventory: ['Contagem do balanço', 'Erro de contagem anterior'],
} as const;

export function getReasonSuggestions(
  operation: StockMovementType,
  direction: StockMovementDirection | null,
): readonly string[] {
  switch (operation) {
    case 'purchase':
      return [];
    case 'return':
      return direction === 'out'
        ? REASON_SUGGESTIONS.supplierReturn
        : REASON_SUGGESTIONS.customerReturn;
    default:
      return REASON_SUGGESTIONS[operation];
  }
}

/** O que o painel entrega à página depois de gravar. */
export interface StockMovementSaved {
  /** O estoque do produto já com a movimentação. */
  item: StockItem;
  movement: StockMovementInput;
  /** O aviso para a página mostrar, como "Entrada registrada". */
  message: string;
}

/** Produto como o painel procura e mostra: o cadastro, os extras e o estoque. */
export interface PanelProduct {
  product: Product;
  extras: ProductExtras;
  /** Undefined enquanto o estoque carrega ou se o produto não tem estoque. */
  stock: StockItem | undefined;
}

const MAX_SUGGESTIONS = 6;

/**
 * O que o campo do código mostra com o produto escolhido, como no Figma:
 * "7891033481023 - Pilha AA Alcalina 4un". Sem EAN, vale o SKU.
 */
export function getProductCodeLabel({ product, extras }: PanelProduct): string {
  return `${extras.barcode ?? formatSku(extras.sku)} - ${product.name}`;
}

// O SKU aparece com "#" na tela; quem digita pode ou não colocar.
function toComparableCode(text: string): string {
  return toComparableText(text.trim().replace(/^#/, ''));
}

/** O produto cujo EAN ou SKU é exatamente o digitado (ou lido pelo leitor). */
export function findProductByExactCode(
  products: readonly PanelProduct[],
  code: string,
): PanelProduct | undefined {
  const wanted = toComparableCode(code);
  if (!wanted) return undefined;
  return products.find(
    ({ extras }) =>
      extras.barcode === wanted || toComparableCode(extras.sku) === wanted,
  );
}

// Quanto menor, mais acima na lista: o código exato, depois o começo do
// código ou do nome, e por último o texto em qualquer parte. -1 fica de fora.
function getMatchRank(
  { product, extras }: PanelProduct,
  query: string,
): number {
  const name = toComparableText(product.name);
  const codes = [extras.barcode ?? '', toComparableCode(extras.sku)];
  if (codes.includes(query)) return 0;
  if (codes.some((code) => code.startsWith(query))) return 1;
  if (name.startsWith(query)) return 2;
  if (name.includes(query) || codes.some((code) => code.includes(query))) {
    return 3;
  }
  return -1;
}

/** Sugestões do campo do código, pelo nome, pelo SKU ou pelo EAN. */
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
  'supplier',
  'date',
  'quantity',
  'unitCost',
  'expiry',
] as const;

export type MovementFormField = (typeof MOVEMENT_FORM_FIELDS)[number];
export type MovementFormErrors = Partial<Record<MovementFormField, string>>;

export interface MovementFormValues {
  operation: StockMovementType;
  /** Sentido da devolução e do ajuste; null nos outros tipos. */
  direction: StockMovementDirection | null;
  /** O estoque do produto escolhido; null sem produto. */
  stock: StockItem | null;
  invoiceNumber: string;
  supplierId: string;
  date: string;
  today: string;
  quantityText: string;
  unitCostText: string;
  expiryText: string;
}

// Número da NF-e: até 9 dígitos, com os zeros da frente ("004812").
const INVOICE_NUMBER = /^\d{1,9}$/;

function validateQuantity(values: MovementFormValues): string | undefined {
  const { operation, direction, stock } = values;
  const quantity = parseQuantity(values.quantityText);
  const problem = validateStockMovement(
    stock?.currentStock ?? 0,
    operation,
    quantity ?? Number.NaN,
    direction,
  );
  if (problem === 'invalidQuantity') {
    return operation === 'inventory'
      ? 'Informe a quantidade contada, um número inteiro a partir de zero.'
      : 'Informe uma quantidade inteira maior que zero.';
  }
  // Sem produto, o aviso do produto já basta.
  if (problem === 'exceedsStock' && stock) {
    return describeExceedsStock(operation, stock);
  }
  return undefined;
}

function validateUnitCost(text: string): string | undefined {
  if (!text.trim()) return undefined;
  const cents = parsePriceToCents(text);
  if (cents === undefined) return 'Informe um custo válido, como 8,20.';
  if (cents > MAX_PRICE_CENTS) return 'Custo acima do máximo aceito.';
  return undefined;
}

/**
 * Confere o que o painel vai gravar: o produto, a quantidade e, na compra,
 * a NF e o fornecedor. Lote e custo são opcionais; se vierem, precisam
 * estar no formato.
 */
export function validateMovementForm(
  values: MovementFormValues,
): MovementFormErrors {
  const errors: MovementFormErrors = {};
  if (!values.stock) {
    errors.product = 'Escolha o produto pelo código de barras, SKU ou nome.';
  }
  if (values.operation === 'purchase') {
    if (!values.invoiceNumber.trim()) {
      errors.invoiceNumber = 'Informe o número da NF-e.';
    } else if (!INVOICE_NUMBER.test(values.invoiceNumber.trim())) {
      errors.invoiceNumber = 'Use só os números da NF-e, até 9 dígitos.';
    }
    if (!values.supplierId) errors.supplier = 'Escolha o fornecedor.';
  }
  if (!values.date) {
    errors.date = 'Informe a data.';
  } else if (values.date > values.today) {
    errors.date = 'A data não pode ser depois de hoje.';
  }
  errors.quantity = validateQuantity(values);
  errors.unitCost = validateUnitCost(values.unitCostText);
  if (parseExpiry(values.expiryText) === undefined) {
    errors.expiry = 'Informe a validade como mês/ano, por exemplo 12/2026.';
  }
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  ) as MovementFormErrors;
}
