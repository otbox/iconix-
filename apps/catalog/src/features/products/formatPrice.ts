const CENTS_PER_REAL = 100;

const brazilianCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatPriceInCents(priceInCents: number): string {
  return brazilianCurrencyFormatter.format(priceInCents / CENTS_PER_REAL);
}
