/** "Aumentar" ou "Reduzir" do Reajuste em Lote. */
export type PriceAdjustmentDirection = 'increase' | 'decrease';

/**
 * Preço depois do reajuste, em centavos inteiros (o backend só aceita
 * centavos): R$ 19,90 + 10% = R$ 21,89. O meio centavo arredonda para cima.
 */
export function adjustPriceByPercent(
  cents: number,
  percent: number,
  direction: PriceAdjustmentDirection,
): number {
  const factor =
    direction === 'increase' ? 1 + percent / 100 : 1 - percent / 100;
  // O toFixed tira o resto da conta em ponto flutuante: 15 × 0,7 dá
  // 10,499999999999998, que tem de arredondar como 10,5.
  return Math.round(Number((cents * factor).toFixed(6)));
}
