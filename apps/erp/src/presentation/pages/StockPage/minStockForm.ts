import { isValidMinStock } from '../../../domain/stock/stockRules.js';

/**
 * O texto do campo "Mínimo" vira número só quando é um inteiro a partir de
 * zero, só com dígitos ("12", " 5 "). Vazio, negativo ("-3"), decimal ("2,5"
 * ou "2.5") e o que não é número dão null, e nada é enviado.
 */
export function parseMinStock(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return isValidMinStock(value) ? value : null;
}
