import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateProductDto } from './create-product.dto.js';
import { UpdateProductDto } from './update-product.dto.js';

const VALID_CREATE = { name: 'Suco 1L', category: 'Bebidas', basePrice: 979 };

// Mensagens por campo, com as mesmas opções do ValidationPipe global.
async function messages(
  dto: new () => object,
  payload: object,
): Promise<Record<string, string[]>> {
  const errors = await validate(plainToInstance(dto, payload), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return Object.fromEntries(
    errors.map((e) => [e.property, Object.values(e.constraints ?? {})]),
  );
}

describe.each([
  ['CreateProductDto', CreateProductDto, VALID_CREATE],
  ['UpdateProductDto', UpdateProductDto, {}],
])('%s: limite dos preços (int do banco)', (_name, dto, base) => {
  // Acima de 2147483647 o Postgres recusaria a coluna int com erro 500.
  it.each(['basePrice', 'costPrice'])(
    'recusa %s acima de 2147483647 com mensagem em português',
    async (field) => {
      await expect(
        messages(dto, { ...base, [field]: '2147483648' }),
      ).resolves.toEqual({
        [field]: [`${field} não pode passar de R$ 21.474.836,47.`],
      });
    },
  );

  it.each(['basePrice', 'costPrice'])(
    'aceita %s em 2147483647',
    async (field) => {
      await expect(
        messages(dto, { ...base, [field]: '2147483647' }),
      ).resolves.toEqual({});
    },
  );
});
