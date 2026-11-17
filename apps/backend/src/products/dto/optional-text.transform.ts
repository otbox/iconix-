import type { TransformFnParams } from 'class-transformer';

// O multipart não manda null: o texto vazio (ou só com espaços) é o "sem
// valor", e o null passa pelo @IsOptional sem ser validado. O texto que
// sobra vai sem os espaços das pontas.
export function emptyTextToNull({ value }: TransformFnParams): unknown {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  return text === '' ? null : text;
}

// O multipart só manda texto: a lista chega como JSON ('["Bateria 8h"]').
// Um JSON que não é lista de textos segue como veio, e o @IsArray/@IsString
// recusa com 400. Os textos perdem os espaços das pontas, e os vazios saem.
export function jsonTextList({ value }: TransformFnParams): unknown {
  let parsed: unknown = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return value;
    }
  }
  if (!Array.isArray(parsed)) return parsed;
  if (!parsed.every((item) => typeof item === 'string')) return parsed;
  return parsed.map((item) => item.trim()).filter((item) => item !== '');
}
