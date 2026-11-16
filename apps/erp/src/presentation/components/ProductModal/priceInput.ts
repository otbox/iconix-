// Formato brasileiro, com milhar opcional: "19,90", "1.234,56", "R$ 10".
const PT_BR_PRICE = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/;
// Ponto como decimal ("19.90"): é o que digitava quem usava o campo numérico
// antigo, e alguns teclados numéricos de celular só oferecem o ponto. Com até
// 2 casas não se confunde com milhar ("1.234").
const DOT_DECIMAL_PRICE = /^\d+\.\d{1,2}$/;

// Os preços são persistidos pelo backend como inteiros de 32 bits. Acima
// disso ele responde com erro 500 em vez de recusar o valor, então o limite
// é conferido no formulário (R$ 21.474.836,47).
export const MAX_PRICE_CENTS = 2_147_483_647;

export const MAX_PRICE_MESSAGE = `O preço máximo é R$ ${(
  MAX_PRICE_CENTS / 100
).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

// Fora dígitos, ponto, vírgula, "-" (preço negativo, que a validação recusa
// com mensagem própria) e "R$" (prefixo que parsePriceToCents aceita), tudo é
// descartado ao digitar — sobretudo letras, que nunca compõem um preço.
const PRICE_INPUT_DISALLOWED = /[^0-9.,\-\sR$]/g;

/** Remove da entrada tudo que não possa compor um preço, tecla a tecla. */
export function sanitizePriceInput(value: string): string {
  return value.replace(PRICE_INPUT_DISALLOWED, '');
}

/**
 * Converte o texto do campo de preço em centavos; inválido vira undefined.
 * O limite MAX_PRICE_CENTS fica com a validação do formulário, que avisa
 * com uma mensagem própria em vez de "preço inválido".
 */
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
  return Number.isSafeInteger(cents) ? cents : undefined;
}

/**
 * Centavos no formato que o campo de preço aceita de volta ("1.234,56"),
 * para a edição abrir com o preço atual do produto.
 */
export function formatCentsForInput(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// "10", "7,5", "7.5" ou "10%": até duas casas, com vírgula ou ponto.
const PERCENT_PATTERN = /^\d{1,4}(?:[.,]\d{1,2})?$/;

/** A porcentagem digitada; null quando não é um número válido. */
export function parsePercent(text: string): number | null {
  const normalized = text.trim().replace(/\s*%$/, '');
  if (!PERCENT_PATTERN.test(normalized)) return null;
  return Number(normalized.replace(',', '.'));
}

/** A porcentagem no formato que o campo aceita de volta: "7,5", sem milhar. */
export function formatPercentForInput(percent: number): string {
  return percent.toLocaleString('pt-BR', {
    maximumFractionDigits: 2,
    useGrouping: false,
  });
}
