import { BadRequestException } from '@nestjs/common';
import { storeDateKey } from '../stock/store-date.util.js';
import { calculatePixPricing } from './pricing.util.js';

// Promoção do produto (#243): um desconto sobre o preço base, válido de um
// dia a outro da loja (fuso de São Paulo), os dois inclusive. Nada roda no
// fim do período: o preço efetivo é calculado na leitura, então a promoção
// começa e termina sozinha.

export const PROMOTION_TYPES = ['percent', 'fixed'] as const;
export type PromotionType = (typeof PROMOTION_TYPES)[number];

export const PROMOTION_MIN_PERCENT = 1;
export const PROMOTION_MAX_PERCENT = 99;

// As mesmas mensagens aparecem no formulário do ERP.
export const PROMOTION_PERCENT_MESSAGE = `O desconto da promoção deve ser entre ${PROMOTION_MIN_PERCENT}% e ${PROMOTION_MAX_PERCENT}%.`;
export const PROMOTION_FIXED_MESSAGE =
  'O desconto da promoção deve ser menor que o preço do produto.';
export const PROMOTION_PERIOD_MESSAGE =
  'O fim da promoção não pode ser antes do início.';
export const PROMOTION_PIX_MESSAGE =
  'A promoção com o desconto do Pix deixa o preço Pix menor que 1 centavo.';

/** A promoção como fica gravada no produto. */
export interface Promotion {
  type: PromotionType;
  /** % inteiro (1 a 99) ou centavos, conforme o tipo. */
  value: number;
  /** Primeiro dia da promoção, AAAA-MM-DD. */
  startsOn: string;
  /** Último dia da promoção, AAAA-MM-DD (inclusive). */
  endsOn: string;
}

/** Agendada (ainda não começou), vigente ou encerrada (já passou o fim). */
export type PromotionStatus = 'scheduled' | 'active' | 'expired';

/** Os campos de promoção do produto, como a entidade os guarda. */
export interface PromotionColumns {
  promotionType: PromotionType | null;
  promotionValue: number | null;
  promotionStartsOn: string | null;
  promotionEndsOn: string | null;
}

/** A promoção gravada no produto, ou null quando ele não tem. */
export function readPromotion(product: PromotionColumns): Promotion | null {
  const { promotionType, promotionValue, promotionStartsOn, promotionEndsOn } =
    product;
  // Sem um dos quatro (null, ou ausente num objeto montado à mão), não há
  // promoção.
  if (
    !promotionType ||
    typeof promotionValue !== 'number' ||
    !promotionStartsOn ||
    !promotionEndsOn
  ) {
    return null;
  }
  return {
    type: promotionType,
    value: promotionValue,
    startsOn: promotionStartsOn,
    endsOn: promotionEndsOn,
  };
}

/** Situação da promoção no dia da loja de `now`. */
export function getPromotionStatus(
  promotion: Promotion,
  now: Date,
): PromotionStatus {
  // AAAA-MM-DD se compara como texto.
  const today = storeDateKey(now);
  if (today < promotion.startsOn) return 'scheduled';
  if (today > promotion.endsOn) return 'expired';
  return 'active';
}

/** Preço base com o desconto da promoção, em centavos. */
export function applyPromotion(
  basePrice: number,
  promotion: Promotion,
): number {
  if (promotion.type === 'fixed') return basePrice - promotion.value;
  return Math.round((basePrice * (100 - promotion.value)) / 100);
}

/**
 * Fim da promoção como instante: o último milissegundo do último dia, no
 * horário de São Paulo. A loja está em UTC−3 o ano todo (o horário de verão
 * acabou em 2019), então o deslocamento é fixo.
 */
export function promotionEndsAt(endsOn: string): string {
  return new Date(`${endsOn}T23:59:59.999-03:00`).toISOString();
}

export interface EffectivePricing {
  /** Preço base em vigor: o promocional dentro do período, senão o normal. */
  basePrice: number;
  /** Preço Pix em vigor, com o desconto do Pix sobre o basePrice em vigor. */
  pixPrice: number;
  pixDiscountAmount: number;
  /** Preço base normal, só enquanto a promoção vale; senão null. */
  originalPrice: number | null;
  /** Preço Pix normal, só enquanto a promoção vale; senão null. */
  originalPixPrice: number | null;
  /** Fim da promoção (ISO 8601), só enquanto ela vale; senão null. */
  promotionEndsAt: string | null;
}

/**
 * Os preços que valem em `now`. O desconto da promoção incide sobre o preço
 * base, e o preço Pix é recalculado sobre o promocional com o mesmo desconto
 * do Pix. Fora do período, os preços normais, sem originalPrice.
 */
export function calculateEffectivePricing(
  product: PromotionColumns & { basePrice: number; pixDiscountPercent: number },
  now: Date = new Date(),
): EffectivePricing {
  const normal = calculatePixPricing(
    product.basePrice,
    product.pixDiscountPercent,
  );
  const promotion = readPromotion(product);
  if (!promotion || getPromotionStatus(promotion, now) !== 'active') {
    return {
      basePrice: product.basePrice,
      pixPrice: normal.pixPrice,
      pixDiscountAmount: normal.pixDiscountAmount,
      originalPrice: null,
      originalPixPrice: null,
      promotionEndsAt: null,
    };
  }
  const basePrice = applyPromotion(product.basePrice, promotion);
  const promotional = calculatePixPricing(
    basePrice,
    product.pixDiscountPercent,
  );
  return {
    basePrice,
    pixPrice: promotional.pixPrice,
    pixDiscountAmount: promotional.pixDiscountAmount,
    originalPrice: product.basePrice,
    originalPixPrice: normal.pixPrice,
    promotionEndsAt: promotionEndsAt(promotion.endsOn),
  };
}

/**
 * Recusa a promoção que não cabe no preço: % fora de 1 a 99, desconto fixo
 * que não fica abaixo do preço, fim antes do início ou preço Pix zerado. Vale
 * para a promoção nova e para um preço novo de um produto que já tem uma.
 */
export function assertValidPromotion(
  promotion: Promotion,
  basePrice: number,
  pixDiscountPercent: number,
): void {
  if (promotion.type === 'percent') {
    if (
      !Number.isInteger(promotion.value) ||
      promotion.value < PROMOTION_MIN_PERCENT ||
      promotion.value > PROMOTION_MAX_PERCENT
    ) {
      throw new BadRequestException(PROMOTION_PERCENT_MESSAGE);
    }
  } else if (promotion.value < 1 || promotion.value >= basePrice) {
    throw new BadRequestException(PROMOTION_FIXED_MESSAGE);
  }
  if (promotion.endsOn < promotion.startsOn) {
    throw new BadRequestException(PROMOTION_PERIOD_MESSAGE);
  }
  const promotional = applyPromotion(basePrice, promotion);
  if (calculatePixPricing(promotional, pixDiscountPercent).pixPrice < 1) {
    throw new BadRequestException(PROMOTION_PIX_MESSAGE);
  }
}

/**
 * Confere com um preço novo a promoção vigente ou agendada do produto. A
 * encerrada não conta mais: ela não muda o preço de ninguém.
 */
export function assertPromotionFitsPrice(
  product: PromotionColumns,
  basePrice: number,
  pixDiscountPercent: number,
  now: Date = new Date(),
): void {
  const promotion = readPromotion(product);
  if (promotion && getPromotionStatus(promotion, now) !== 'expired') {
    assertValidPromotion(promotion, basePrice, pixDiscountPercent);
  }
}
