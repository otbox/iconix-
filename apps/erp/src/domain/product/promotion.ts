import { calculatePixPricing } from './pricing.js';
import type {
  Product,
  ProductPromotion,
  PromotionPayload,
  PromotionType,
} from './product.types.js';

// Promoção do produto (#243/#244). O backend calcula o preço em vigor; aqui
// ficam a prévia do formulário, a mesma validação do backend (com as mesmas
// mensagens) e o preço normal, que é o que se edita.

export const PROMOTION_MIN_PERCENT = 1;
export const PROMOTION_MAX_PERCENT = 99;

// Iguais às do backend (src/products/promotion.util.ts).
export const PROMOTION_PERCENT_MESSAGE = `O desconto da promoção deve ser entre ${PROMOTION_MIN_PERCENT}% e ${PROMOTION_MAX_PERCENT}%.`;
export const PROMOTION_FIXED_MESSAGE =
  'O desconto da promoção deve ser menor que o preço do produto.';
export const PROMOTION_PERIOD_MESSAGE =
  'O fim da promoção não pode ser antes do início.';
export const PROMOTION_PIX_MESSAGE =
  'A promoção com o desconto do Pix deixa o preço Pix menor que 1 centavo.';
// Só do formulário: o backend recusa com a mensagem do class-validator.
export const PROMOTION_VALUE_REQUIRED_MESSAGE = 'Informe o desconto.';
export const PROMOTION_DATE_REQUIRED_MESSAGE = 'Informe a data.';

/** Os preços normais (sem a promoção), que o cadastro edita. */
export interface RegularPrices {
  basePrice: number;
  pixPrice: number;
}

/**
 * O preço normal do produto: dentro da promoção, o backend manda o
 * promocional em basePrice/pixPrice e o normal em originalPrice/
 * originalPixPrice. Editar o preço a partir do promocional gravaria o
 * desconto no preço de vez.
 */
export function regularPrices(product: Product): RegularPrices {
  return {
    basePrice: product.originalPrice ?? product.basePrice,
    pixPrice: product.originalPixPrice ?? product.pixPrice,
  };
}

/** Preço base com o desconto da promoção, em centavos (a conta do backend). */
export function applyPromotion(
  basePrice: number,
  type: PromotionType,
  value: number,
): number {
  if (type === 'fixed') return basePrice - value;
  return Math.round((basePrice * (100 - value)) / 100);
}

/** Prévia do preço final: no cartão e no Pix, com o desconto do Pix. */
export function previewPromotion(
  basePrice: number,
  pixDiscountPercent: number,
  type: PromotionType,
  value: number,
): RegularPrices {
  const promotional = applyPromotion(basePrice, type, value);
  return {
    basePrice: promotional,
    pixPrice: calculatePixPricing(promotional, pixDiscountPercent).pixPrice,
  };
}

export type PromotionField = 'value' | 'startsOn' | 'endsOn';
export type PromotionErrors = Partial<Record<PromotionField, string>>;

/**
 * As regras do backend, antes de enviar: % inteiro de 1 a 99, desconto fixo
 * menor que o preço normal, fim no mesmo dia do início ou depois e preço Pix
 * de pelo menos 1 centavo. `value` é null quando o campo está vazio ou não é
 * número.
 */
export function validatePromotion(
  input: Omit<PromotionPayload, 'value'> & { value: number | null },
  basePrice: number,
  pixDiscountPercent: number,
): PromotionErrors {
  const errors: PromotionErrors = {};
  const { type, value, startsOn, endsOn } = input;
  if (value === null) {
    errors.value = PROMOTION_VALUE_REQUIRED_MESSAGE;
  } else if (type === 'percent') {
    if (
      !Number.isInteger(value) ||
      value < PROMOTION_MIN_PERCENT ||
      value > PROMOTION_MAX_PERCENT
    ) {
      errors.value = PROMOTION_PERCENT_MESSAGE;
    }
  } else if (value < 1 || value >= basePrice) {
    errors.value = PROMOTION_FIXED_MESSAGE;
  }
  if (
    !errors.value &&
    value !== null &&
    calculatePixPricing(
      applyPromotion(basePrice, type, value),
      pixDiscountPercent,
    ).pixPrice < 1
  ) {
    errors.value = PROMOTION_PIX_MESSAGE;
  }
  if (!startsOn) errors.startsOn = PROMOTION_DATE_REQUIRED_MESSAGE;
  if (!endsOn) errors.endsOn = PROMOTION_DATE_REQUIRED_MESSAGE;
  // AAAA-MM-DD se compara como texto.
  if (startsOn && endsOn && endsOn < startsOn) {
    errors.endsOn = PROMOTION_PERIOD_MESSAGE;
  }
  return errors;
}

/** O dia de hoje na loja (São Paulo), AAAA-MM-DD: o padrão do início. */
export function storeToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(now);
}

/** "AAAA-MM-DD" → "dd/mm". */
export function formatDayMonth(dateKey: string): string {
  const [, month, day] = dateKey.split('-');
  return `${day}/${month}`;
}

/** "Vigente até 10/11", "Agendada: 01/11 a 10/11" ou "Encerrada em 10/11". */
export function describePromotionStatus(promotion: ProductPromotion): string {
  switch (promotion.status) {
    case 'active':
      return `Vigente até ${formatDayMonth(promotion.endsOn)}`;
    case 'scheduled':
      return `Agendada: ${formatDayMonth(promotion.startsOn)} a ${formatDayMonth(promotion.endsOn)}`;
    case 'expired':
      return `Encerrada em ${formatDayMonth(promotion.endsOn)}`;
  }
}
