import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateSaleDto } from './create-sale.dto.js';

const VALID_SALE = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  items: [
    {
      productId: '11111111-1111-4111-8111-111111111111',
      quantity: 2,
      unitPrice: 1500,
    },
  ],
  paymentMethod: 'cash',
};

// Caminho de cada campo recusado, ex.: "items.0.quantity".
function flatten(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap((error) => {
    const path = parent ? `${parent}.${error.property}` : error.property;
    return error.children?.length ? flatten(error.children, path) : [path];
  });
}

// Mesmas opções do ValidationPipe global (app.config.ts).
async function invalidFields(payload: object): Promise<string[]> {
  const dto = plainToInstance(CreateSaleDto, payload);
  return flatten(
    await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
  );
}

function withItem(item: object) {
  return { ...VALID_SALE, items: [{ ...VALID_SALE.items[0], ...item }] };
}

describe('CreateSaleDto', () => {
  it('aceita uma venda válida, com os campos opcionais', async () => {
    await expect(
      invalidFields({
        ...VALID_SALE,
        receivedAmount: 5000,
        discount: 0,
        soldAt: '2026-10-05T14:30:00.000Z',
      }),
    ).resolves.toEqual([]);
  });

  it.each([0, -1, 1.5, '2'])('recusa a quantidade %j', async (quantity) => {
    await expect(invalidFields(withItem({ quantity }))).resolves.toEqual([
      'items.0.quantity',
    ]);
  });

  it.each([0, 9.9])('recusa o preço unitário %j', async (unitPrice) => {
    await expect(invalidFields(withItem({ unitPrice }))).resolves.toEqual([
      'items.0.unitPrice',
    ]);
  });

  it('recusa venda sem itens', async () => {
    await expect(invalidFields({ ...VALID_SALE, items: [] })).resolves.toEqual([
      'items',
    ]);
  });

  it('recusa id e productId que não são uuid', async () => {
    await expect(
      invalidFields({ ...withItem({ productId: 'cafe' }), id: '42' }),
    ).resolves.toEqual(expect.arrayContaining(['id', 'items.0.productId']));
  });

  it('recusa forma de pagamento fora da lista', async () => {
    await expect(
      invalidFields({ ...VALID_SALE, paymentMethod: 'pix' }),
    ).resolves.toEqual(['paymentMethod']);
  });

  it('recusa desconto e valor recebido negativos e data inválida', async () => {
    await expect(
      invalidFields({
        ...VALID_SALE,
        discount: -1,
        receivedAmount: -1,
        soldAt: 'ontem',
      }),
    ).resolves.toEqual(
      expect.arrayContaining(['discount', 'receivedAmount', 'soldAt']),
    );
  });
});
