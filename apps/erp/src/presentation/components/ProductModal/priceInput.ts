// Formato brasileiro, com milhar opcional: "19,90", "1.234,56", "R$ 10".
const PT_BR_PRICE = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/;
// Ponto como decimal ("19.90"): é o que digitava quem usava o campo numérico
// antigo, e alguns teclados numéricos de celular só oferecem o ponto. Com até
// 2 casas não se confunde com milhar ("1.234").
const DOT_DECIMAL_PRICE = /^\d+\.\d{1,2}$/;

/** Converte o texto do campo de preço em centavos; inválido vira undefined. */
export function parsePriceToCents(value: string): number | undefined {
  const normalized = value.trim().replace(/^R\$\s*/, '');
  let amount: number;
  if (PT_BR_PRICE.test(normalized)) {
    amount = Number(normalized.replace(/\./g, '').replace(',', '.'));
  } else if (DOT_DECIMAL_PRICE.test(normalized)) {
    amount = Number(normalized);
  } else {
    return undefined;
  }
  const cents = Math.round(amount * 100);
  // Os preços são persistidos pelo backend como inteiros de 32 bits.
  return Number.isSafeInteger(cents) && cents <= 2_147_483_647
    ? cents
    : undefined;
}
