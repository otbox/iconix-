// Mesma regra do backend (apps/backend/src/products/gtin.util.ts): o
// formulário avisa antes do envio o que o servidor recusaria.

// EAN-8, UPC-A (12), EAN-13 e GTIN-14: os códigos de barras do comércio.
const GTIN_PATTERN = /^(?:\d{8}|\d{12,14})$/;

/** Só dígitos, com 8, 12, 13 ou 14 posições. Não confere o verificador. */
export function hasGtinFormat(value: string): boolean {
  return GTIN_PATTERN.test(value);
}

// Dígito verificador GS1: da direita para a esquerda, sem contar o último
// dígito, os pesos alternam 3 e 1; o verificador completa a soma até a
// próxima dezena.
function computeCheckDigit(digitsWithoutCheck: string): number {
  let sum = 0;
  for (let i = 0; i < digitsWithoutCheck.length; i++) {
    const digit = Number(digitsWithoutCheck[digitsWithoutCheck.length - 1 - i]);
    sum += digit * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/** Se o texto é um código de barras GTIN (EAN/UPC) com o verificador certo. */
export function isValidGtin(value: string): boolean {
  if (!hasGtinFormat(value)) return false;
  return computeCheckDigit(value.slice(0, -1)) === Number(value.slice(-1));
}
