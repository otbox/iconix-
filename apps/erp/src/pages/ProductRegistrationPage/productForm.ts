export function parsePriceToCents(value: string): number | undefined {
  const normalized = value
    .trim()
    .replace(/R\$\s?/gi, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const amount = Number(normalized);

  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  return Math.round(amount * 100);
}
