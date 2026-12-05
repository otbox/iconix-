import type { FindOptionsWhere } from 'typeorm';
import type { Product } from './entities/product.entity.js';
import { normalizeProductCode } from './product-code.util.js';

/**
 * O produto do código lido pelo leitor ou digitado (#308): primeiro o código
 * de barras exato, depois o código interno (com ou sem "#", maiúsculas ou
 * minúsculas). `find` é o findOneBy do repositório ou da transação, para a
 * mesma busca servir à rota de produto e à entrada em lote.
 */
export async function findProductByCode(
  find: (where: FindOptionsWhere<Product>) => Promise<Product | null>,
  rawCode: string,
): Promise<Product | null> {
  const barcode = rawCode.trim();
  const code = normalizeProductCode(rawCode);
  if (!barcode || !code) return null;
  return (await find({ barcode })) ?? (await find({ code }));
}

/** "Nenhum produto com o código 789...": o 404 da busca e do lote. */
export function describeUnknownCodes(codes: readonly string[]): string {
  const list = codes.map((code) => code.trim()).join(', ');
  return codes.length === 1
    ? `Nenhum produto com o código ${list}.`
    : `Nenhum produto com os códigos ${list}.`;
}
