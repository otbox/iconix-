import type { TransformFnParams } from 'class-transformer';

// O multipart não manda null: o texto vazio (ou só com espaços) é o "sem
// valor", e o null passa pelo @IsOptional sem ser validado. O texto que
// sobra vai sem os espaços das pontas.
export function emptyTextToNull({ value }: TransformFnParams): unknown {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  return text === '' ? null : text;
}
