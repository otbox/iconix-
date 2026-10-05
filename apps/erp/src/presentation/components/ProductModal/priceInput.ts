export function parsePriceToCents(value: string): number | undefined {
  const normalized = value.trim().replace(/^R\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(normalized)) {
    return undefined;
  }
  const amount = Number(normalized.replace(/\./g, '').replace(',', '.'));
  const cents = Math.round(amount * 100);
  // Os preços são persistidos pelo backend como inteiros de 32 bits.
  return Number.isSafeInteger(cents) && cents <= 2_147_483_647
    ? cents
    : undefined;
}
