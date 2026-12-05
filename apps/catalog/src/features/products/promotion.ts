import type { CatalogProduct } from './types.js';

// Promoção do produto (#243/#245): o backend já manda os preços em vigor
// (pixPrice e basePrice) e, só enquanto a promoção vale, os preços normais
// (originalPixPrice e originalPrice) e o fim dela (promotionEndsAt). A
// vitrine não calcula promoção nenhuma: só lê esses campos. Encerrada a
// promoção, o backend para de mandá-los e o "de/por" some sozinho.

export type ProductPromotion = {
  /** Preço Pix normal, o "de" que aparece riscado. */
  originalPixPriceInCents: number;
  /** Quanto o cliente economiza no Pix, em centavos. */
  savingsInCents: number;
  /** Desconto arredondado, para o selo "-N%". */
  discountPercent: number;
  /** Último dia da promoção no horário da loja, "dd/mm". */
  validUntil: string;
};

// O fim vem como o último instante do dia em São Paulo; formatado no fuso da
// loja, dá o mesmo dia para quem abre o catálogo de qualquer lugar.
const validUntilFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'America/Sao_Paulo',
});

/** A promoção vigente do produto, ou null quando ele está no preço normal. */
export function getProductPromotion(
  product: CatalogProduct,
): ProductPromotion | null {
  const { originalPrice, promotionEndsAt } = product;
  if (typeof originalPrice !== 'number' || !promotionEndsAt) return null;
  const endsAt = new Date(promotionEndsAt);
  if (Number.isNaN(endsAt.getTime())) return null;
  // Sem o Pix normal (resposta incompleta), o "de" é o preço do cartão.
  const originalPixPrice = product.originalPixPrice ?? originalPrice;
  // Só é promoção se o preço em destaque ficou menor que o normal.
  if (originalPixPrice <= product.pixPrice) return null;
  const savingsInCents = originalPixPrice - product.pixPrice;
  return {
    originalPixPriceInCents: originalPixPrice,
    savingsInCents,
    discountPercent: Math.round((savingsInCents / originalPixPrice) * 100),
    validUntil: validUntilFormatter.format(endsAt),
  };
}
