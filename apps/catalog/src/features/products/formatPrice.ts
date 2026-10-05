const CENTS_PER_REAL = 100;

const brazilianCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatPriceInCents(priceInCents: number): string {
  return brazilianCurrencyFormatter.format(priceInCents / CENTS_PER_REAL);
}

// Valor de cada parcela ("em até 2× de R$ 32,50"). Arredonda para cima, em
// centavos: com R$ 99,99 em 2×, a parcela é R$ 50,00, e a soma das parcelas
// nunca fica abaixo do preço.
export function getInstallmentPriceInCents(
  priceInCents: number,
  installments: number,
): number {
  if (!Number.isInteger(installments) || installments < 1) {
    throw new RangeError(
      `Número de parcelas inválido: ${installments}. Use um inteiro a partir de 1.`,
    );
  }
  return Math.ceil(priceInCents / installments);
}
