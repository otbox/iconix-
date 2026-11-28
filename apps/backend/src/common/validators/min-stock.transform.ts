import type { TransformFnParams } from 'class-transformer';

/**
 * Mínimo de estoque que chega no corpo. Null e texto vazio viram null, o
 * "usa o mínimo padrão da loja" (o multipart não manda null, então o vazio
 * faz esse papel). Texto com número vira número; o resto passa como veio,
 * para o @IsInt recusar. Fica no lugar do @Type(() => Number), que faria do
 * texto vazio um 0.
 */
export function toMinStockValue({ value }: TransformFnParams): unknown {
  if (value === null) return null;
  if (typeof value !== 'string') return value;
  const text = value.trim();
  return text === '' ? null : Number(text);
}
