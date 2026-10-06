// Os valores do PDV são inteiros em centavos, como o sellingPrice do backend,
// para as somas e o troco não acumularem erro de arredondamento.
export const CENTS_PER_REAL = 100;

const brazilianCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatPriceInCents(priceInCents: number): string {
  return brazilianCurrencyFormatter.format(priceInCents / CENTS_PER_REAL);
}

const inputAmountFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "351,50" (sem "R$"), para preencher um campo de dinheiro. */
export function formatCentsForInput(priceInCents: number): string {
  return inputAmountFormatter.format(priceInCents / CENTS_PER_REAL);
}

/** A pdv-local-api guarda o total da venda em reais (coluna `real`). */
export function centsToReais(priceInCents: number): number {
  return priceInCents / CENTS_PER_REAL;
}

// "1.234" sem vírgula é milhar (jeito brasileiro), e não 1,234.
const THOUSANDS_ONLY_PATTERN = /^\d{1,3}(\.\d{3})+$/;
// Aceita a vírgula no fim ("350,"), que aparece enquanto a pessoa digita.
const AMOUNT_PATTERN = /^(\d+)(?:\.(\d{0,2}))?$/;

/**
 * Lê o valor digitado num campo de dinheiro ("350", "350,00", "1.234,56",
 * "R$ 21,50" ou "21.50") e devolve em centavos. Devolve null quando o campo
 * está vazio ou o texto não é um valor válido.
 */
export function parseReaisToCents(text: string): number | null {
  const compact = text.replace(/R\$/i, '').replace(/\s/g, '');
  if (compact === '') return null;

  let normalized = compact;
  if (compact.includes(',')) {
    normalized = compact.replace(/\./g, '').replace(',', '.');
  } else if (THOUSANDS_ONLY_PATTERN.test(compact)) {
    normalized = compact.replace(/\./g, '');
  }

  const match = AMOUNT_PATTERN.exec(normalized);
  if (!match) return null;

  const [, reais, cents = ''] = match;
  const valueInCents =
    Number(reais) * CENTS_PER_REAL + Number(cents.padEnd(2, '0'));

  return Number.isSafeInteger(valueInCents) ? valueInCents : null;
}
