import {
  calculateMarkupPercent,
  calculatePixPricing,
  calculatePriceFromMarkup,
  MAX_PIX_DISCOUNT_PERCENT,
  type PixPricing,
} from '../../../domain/product/pricing.js';
import {
  formatCentsForInput,
  formatPercentForInput,
  MAX_PRICE_CENTS,
  MAX_PRICE_MESSAGE,
  parsePercent,
  parsePriceToCents,
} from '../ProductModal/priceInput.js';

// Estado e regras do bloco de precificação (custo, markup, preço e desconto
// do Pix), sem React. O preço base (o do cartão) é o que se guarda; o markup,
// o preço Pix e os lucros saem dele.
//
// O preço e o markup se calculam um ao outro, então só um dos dois é o texto
// digitado (o "driver", o último campo que a pessoa mexeu); o outro é
// mostrado já calculado. Assim o campo que se digita nunca é reescrito no
// meio da digitação, e nada é guardado em dobro.

/** O que o cadastro ou o produto já tem, em centavos e %. */
export interface PricingSource {
  costPrice: number;
  basePrice: number;
  pixDiscountPercent: number;
}

export type PricingDriver = 'price' | 'markup';

export interface PricingState {
  costText: string;
  driver: PricingDriver;
  /** O preço digitado; vale quando o driver é o preço. */
  priceText: string;
  /** O markup digitado; vale quando o driver é o markup. */
  markupText: string;
  pixEnabled: boolean;
  pixDiscountText: string;
}

/**
 * Campos vazios no cadastro; na edição, os dados do produto. O custo zero,
 * que o backend grava quando o cadastro não informa o custo, abre vazio.
 */
export function toPricingState(source?: PricingSource): PricingState {
  const hasDiscount = (source?.pixDiscountPercent ?? 0) > 0;
  return {
    costText: source?.costPrice ? formatCentsForInput(source.costPrice) : '',
    driver: 'price',
    priceText: source?.basePrice ? formatCentsForInput(source.basePrice) : '',
    markupText: '',
    pixEnabled: hasDiscount,
    pixDiscountText:
      source && hasDiscount
        ? formatPercentForInput(source.pixDiscountPercent)
        : '',
  };
}

export interface ResolvedPricing {
  /** O custo em centavos; vazio vale zero e um texto inválido, undefined. */
  costCents: number | undefined;
  /** O preço base em centavos; undefined enquanto não dá para calcular. */
  baseCents: number | undefined;
  /** O que o campo de preço mostra, digitado ou calculado pelo markup. */
  priceText: string;
  /** O que o campo de markup mostra, digitado ou calculado pelo preço. */
  markupText: string;
  /** O markup do preço base sobre o custo; null sem custo ou sem preço. */
  markupPercent: number | null;
  /** O desconto do Pix em %: 0 sem desconto, undefined se o texto é inválido. */
  discountPercent: number | undefined;
  /** Preço Pix e desconto; undefined enquanto o preço ou o desconto faltam. */
  pix: PixPricing | undefined;
  /** O lucro por unidade no preço base, em centavos. */
  profit: number | undefined;
  /** O markup e o lucro por unidade vendendo no Pix. */
  pixMarkupPercent: number | null;
  pixProfit: number | undefined;
}

function parseCost(text: string): number | undefined {
  return text.trim() ? parsePriceToCents(text) : 0;
}

// Markup com até 2 casas, como o campo o aceita de volta.
function roundPercent(percent: number): number {
  return Math.round(percent * 100) / 100;
}

/** O que cada campo mostra e o que sai da conta, a partir do que foi digitado. */
export function resolvePricing(state: PricingState): ResolvedPricing {
  const costCents = parseCost(state.costText);
  const hasCost = costCents !== undefined && costCents > 0;

  let baseCents: number | undefined;
  let priceText: string;
  let markupText: string;
  if (state.driver === 'price') {
    baseCents = state.priceText.trim()
      ? parsePriceToCents(state.priceText)
      : undefined;
    priceText = state.priceText;
    const markup =
      hasCost && baseCents !== undefined
        ? calculateMarkupPercent(costCents, baseCents)
        : null;
    markupText =
      markup === null ? '' : formatPercentForInput(roundPercent(markup));
  } else {
    const markup = parsePercent(state.markupText);
    baseCents =
      hasCost && markup !== null
        ? calculatePriceFromMarkup(costCents, markup)
        : undefined;
    priceText = baseCents === undefined ? '' : formatCentsForInput(baseCents);
    markupText = state.markupText;
  }

  const markupPercent =
    hasCost && baseCents !== undefined
      ? calculateMarkupPercent(costCents, baseCents)
      : null;

  let discountPercent: number | undefined;
  if (!state.pixEnabled) discountPercent = 0;
  else {
    const typed = parsePercent(state.pixDiscountText);
    discountPercent = typed === null ? undefined : typed;
  }

  const pix =
    baseCents !== undefined &&
    discountPercent !== undefined &&
    discountPercent <= MAX_PIX_DISCOUNT_PERCENT
      ? calculatePixPricing(baseCents, discountPercent)
      : undefined;

  return {
    costCents,
    baseCents,
    priceText,
    markupText,
    markupPercent,
    discountPercent,
    pix,
    profit:
      baseCents !== undefined && costCents !== undefined
        ? baseCents - costCents
        : undefined,
    pixMarkupPercent:
      hasCost && pix ? calculateMarkupPercent(costCents, pix.pixPrice) : null,
    pixProfit:
      pix && costCents !== undefined ? pix.pixPrice - costCents : undefined,
  };
}

/** Os campos do bloco que têm mensagem de erro própria. */
export const PRICING_FIELDS = [
  'costPrice',
  'markup',
  'basePrice',
  'pixDiscountPercent',
] as const;
export type PricingField = (typeof PRICING_FIELDS)[number];
export type PricingErrors = Partial<Record<PricingField, string>>;

/** Ids dos campos do bloco, para o formulário levar o foco ao que tem erro. */
export function getPricingFieldIds(
  prefix: string,
): Record<PricingField, string> {
  return {
    costPrice: `${prefix}-cost-price`,
    markup: `${prefix}-markup`,
    basePrice: `${prefix}-base-price`,
    pixDiscountPercent: `${prefix}-pix-discount`,
  };
}

// "-5" não chega a ser um preço para o conversor, mas a pessoa quis dizer um
// valor: o aviso explica o que falta em vez de dizer só "inválido".
function isNegative(value: string): boolean {
  return /^(?:R\$\s*)?-/.test(value.trim());
}

function validateCost(state: PricingState, resolved: ResolvedPricing) {
  if (!state.costText.trim()) return undefined;
  if (isNegative(state.costText))
    return 'O preço de custo não pode ser negativo';
  if (resolved.costCents === undefined)
    return 'Informe um preço de custo válido, como 12,50';
  if (resolved.costCents > MAX_PRICE_CENTS) return MAX_PRICE_MESSAGE;
  return undefined;
}

function validatePrice(state: PricingState, resolved: ResolvedPricing) {
  if (state.driver === 'markup') {
    if (
      resolved.baseCents !== undefined &&
      resolved.baseCents > MAX_PRICE_CENTS
    )
      return MAX_PRICE_MESSAGE;
    return undefined;
  }
  if (!state.priceText.trim()) return 'Informe o preço no cartão (preço base)';
  if (isNegative(state.priceText))
    return 'O preço no cartão precisa ser maior que zero';
  if (resolved.baseCents === undefined)
    return 'Informe um preço no cartão válido, como 21,90';
  if (resolved.baseCents <= 0)
    return 'O preço no cartão precisa ser maior que zero';
  if (resolved.baseCents > MAX_PRICE_CENTS) return MAX_PRICE_MESSAGE;
  return undefined;
}

function validateMarkup(state: PricingState, resolved: ResolvedPricing) {
  if (state.driver !== 'markup') return undefined;
  if (parsePercent(state.markupText) === null)
    return 'Informe o markup em porcentagem, como 85 ou 12,5';
  if ((resolved.costCents ?? 0) <= 0)
    return 'Informe o preço de custo para calcular o preço pelo markup';
  return undefined;
}

function validateDiscount(state: PricingState, resolved: ResolvedPricing) {
  if (!state.pixEnabled) return undefined;
  if (resolved.discountPercent === undefined)
    return 'Informe o desconto do Pix em porcentagem, como 5 ou 7,5';
  if (resolved.discountPercent <= 0)
    return 'O desconto do Pix precisa ser maior que zero';
  if (resolved.discountPercent > MAX_PIX_DISCOUNT_PERCENT)
    return 'O desconto máximo do Pix é 99,99%';
  if (resolved.pix && resolved.pix.pixPrice < 1)
    return 'Esse desconto deixa o preço Pix menor que R$ 0,01';
  return undefined;
}

/** As mensagens do bloco, só dos campos com erro. */
export function validatePricing(state: PricingState): PricingErrors {
  const resolved = resolvePricing(state);
  const errors: PricingErrors = {
    costPrice: validateCost(state, resolved),
    markup: validateMarkup(state, resolved),
    basePrice: validatePrice(state, resolved),
    pixDiscountPercent: validateDiscount(state, resolved),
  };
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  ) as PricingErrors;
}

/**
 * Algo mudou em relação a como o bloco abriu: o custo, o preço, o markup ou o
 * desconto. Compara o que cada campo mostra, para um valor digitado e depois
 * apagado, ou escrito de outro jeito mas igual, não contar como mudança.
 */
export function isPricingEdited(
  state: PricingState,
  source?: PricingSource,
): boolean {
  const initial = resolvePricing(toPricingState(source));
  const current = resolvePricing(state);
  const initialState = toPricingState(source);
  return (
    state.costText.trim() !== initialState.costText ||
    current.priceText.trim() !== initial.priceText ||
    (state.driver === 'markup' && state.markupText.trim() !== '') ||
    state.pixEnabled !== initialState.pixEnabled ||
    (state.pixEnabled &&
      state.pixDiscountText.trim() !== initialState.pixDiscountText)
  );
}

/** Os valores prontos para gravar; undefined se algum campo não vale. */
export interface PricingValues {
  costPrice: number;
  basePrice: number;
  pixDiscountPercent: number;
}

export function toPricingValues(
  state: PricingState,
): PricingValues | undefined {
  const { costCents, baseCents, discountPercent } = resolvePricing(state);
  if (
    costCents === undefined ||
    baseCents === undefined ||
    discountPercent === undefined
  ) {
    return undefined;
  }
  return {
    costPrice: costCents,
    basePrice: baseCents,
    pixDiscountPercent: discountPercent,
  };
}
