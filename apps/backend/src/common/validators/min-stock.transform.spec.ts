import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { UpdateProductDto } from '../../products/dto/update-product.dto.js';
import { UpdateStockDto } from '../../stock/dto/update-stock.dto.js';

async function check<T extends object>(
  dto: new () => T,
  body: Record<string, unknown>,
) {
  const instance = plainToInstance(dto, body);
  const errors = await validate(instance);
  return { instance, errors };
}

describe('mínimo de estoque no corpo', () => {
  it.each([
    ['texto vazio (multipart)', '', null],
    ['só espaços', '  ', null],
    ['número em texto', '4', 4],
    ['zero', '0', 0],
  ])('produto: %s vira %s', async (_label, minStock, expected) => {
    const { instance, errors } = await check(UpdateProductDto, { minStock });

    expect(errors).toEqual([]);
    expect(instance.minStock).toBe(expected);
  });

  it.each(['-1', '1.5', 'abc'])('produto: recusa "%s"', async (minStock) => {
    const { errors } = await check(UpdateProductDto, { minStock });

    expect(errors).not.toEqual([]);
  });

  it('estoque: null volta ao padrão da loja', async () => {
    const { instance, errors } = await check(UpdateStockDto, {
      minStock: null,
    });

    expect(errors).toEqual([]);
    expect(instance.minStock).toBeNull();
  });

  it('estoque: sem minStock é recusado', async () => {
    const { errors } = await check(UpdateStockDto, {});

    expect(errors.map((error) => error.property)).toContain('minStock');
  });

  it.each([-1, 1.5])('estoque: recusa %s', async (minStock) => {
    const { errors } = await check(UpdateStockDto, { minStock });

    expect(errors).not.toEqual([]);
  });
});
