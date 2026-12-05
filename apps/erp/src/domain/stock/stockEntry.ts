import type { Product } from '../product/product.types.js';
import type { StockEntryBatchInput } from './stock.types.js';

// Lista do "Modo entrada" da tela de Estoque (#300): cada leitura soma 1 na
// linha do produto, e a quantidade pode ser ajustada antes de confirmar.

/** Uma linha da entrada: o produto lido e o texto do campo de quantidade. */
export interface StockEntryLine {
  product: Pick<Product, 'id' | 'name' | 'code' | 'barcode'>;
  /** Texto do campo, para a pessoa poder apagar e digitar de novo. */
  quantityText: string;
}

/** Quantidade válida da linha: inteiro a partir de 1; null se não for. */
export function parseEntryQuantity(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const quantity = Number(text.trim());
  return quantity >= 1 && Number.isSafeInteger(quantity) ? quantity : null;
}

/**
 * Leitura de um produto: +1 na linha dele (que sobe para o topo, onde a
 * pessoa está olhando) ou uma linha nova com 1. Uma quantidade que estava
 * inválida (apagada) volta a contar a partir de 1.
 */
export function addScannedProduct(
  lines: readonly StockEntryLine[],
  product: StockEntryLine['product'],
): StockEntryLine[] {
  const existing = lines.find((line) => line.product.id === product.id);
  const quantity = existing
    ? (parseEntryQuantity(existing.quantityText) ?? 0) + 1
    : 1;
  return [
    { product, quantityText: String(quantity) },
    ...lines.filter((line) => line.product.id !== product.id),
  ];
}

export function setEntryQuantity(
  lines: readonly StockEntryLine[],
  productId: string,
  quantityText: string,
): StockEntryLine[] {
  return lines.map((line) =>
    line.product.id === productId
      ? { ...line, quantityText: quantityText.replace(/\D/g, '') }
      : line,
  );
}

export function removeEntryLine(
  lines: readonly StockEntryLine[],
  productId: string,
): StockEntryLine[] {
  return lines.filter((line) => line.product.id !== productId);
}

/** Total de unidades das linhas válidas. */
export function countEntryUnits(lines: readonly StockEntryLine[]): number {
  return lines.reduce(
    (sum, line) => sum + (parseEntryQuantity(line.quantityText) ?? 0),
    0,
  );
}

/**
 * Corpo do POST /api/v1/stock/movements/batch, ou null quando alguma linha
 * está sem quantidade válida (o backend recusaria o lote inteiro).
 */
export function buildEntryBatch(
  lines: readonly StockEntryLine[],
  date: string,
): StockEntryBatchInput | null {
  const items: StockEntryBatchInput['items'] = [];
  for (const line of lines) {
    const quantity = parseEntryQuantity(line.quantityText);
    if (quantity === null) return null;
    items.push({ productId: line.product.id, quantity });
  }
  return items.length > 0 ? { date, items } : null;
}
