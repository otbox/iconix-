import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  FindSalesQueryDto,
  SalesDateRangeQueryDto,
  TopProductsQueryDto,
} from './find-sales-query.dto.js';

// Mesmas opções do ValidationPipe global (app.config.ts). A query chega
// sempre como texto.
async function invalidFields(
  dtoClass:
    | typeof FindSalesQueryDto
    | typeof TopProductsQueryDto
    | typeof SalesDateRangeQueryDto,
  query: Record<string, string>,
): Promise<string[]> {
  const dto = plainToInstance(dtoClass, query);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

describe('FindSalesQueryDto', () => {
  it('aceita a query sem nada (hoje, página 1)', async () => {
    await expect(invalidFields(FindSalesQueryDto, {})).resolves.toEqual([]);
  });

  it('aceita período, página, limite e filtros válidos', async () => {
    await expect(
      invalidFields(FindSalesQueryDto, {
        from: '2026-11-01',
        to: '2026-11-17',
        page: '2',
        limit: '100',
        paymentMethod: 'cash',
        productId: '11111111-1111-4111-8111-111111111111',
      }),
    ).resolves.toEqual([]);
  });

  it.each([
    ['dia que não existe', '2026-02-30'],
    ['formato do Brasil', '17/11/2026'],
    ['com hora', '2026-11-17T10:00:00Z'],
    ['texto', 'ontem'],
  ])('recusa data inválida (%s)', async (_case, value) => {
    await expect(
      invalidFields(FindSalesQueryDto, { from: value }),
    ).resolves.toEqual(['from']);
  });

  it('recusa limit acima de 100 e page zero', async () => {
    await expect(
      invalidFields(FindSalesQueryDto, { limit: '101', page: '0' }),
    ).resolves.toEqual(expect.arrayContaining(['limit', 'page']));
  });

  it('recusa forma de pagamento que o caixa não aceita e produto sem uuid', async () => {
    await expect(
      invalidFields(FindSalesQueryDto, {
        paymentMethod: 'boleto',
        productId: '1',
      }),
    ).resolves.toEqual(expect.arrayContaining(['paymentMethod', 'productId']));
  });
});

describe('TopProductsQueryDto', () => {
  it('recusa limit acima de 100 e filtro por produto', async () => {
    await expect(
      invalidFields(TopProductsQueryDto, {
        limit: '101',
        productId: '11111111-1111-4111-8111-111111111111',
      }),
    ).resolves.toEqual(expect.arrayContaining(['limit', 'productId']));
  });
});

describe('SalesDateRangeQueryDto', () => {
  it('aceita a query sem nada (hoje) e um período válido', async () => {
    await expect(invalidFields(SalesDateRangeQueryDto, {})).resolves.toEqual(
      [],
    );
    await expect(
      invalidFields(SalesDateRangeQueryDto, {
        from: '2026-11-12',
        to: '2026-11-18',
      }),
    ).resolves.toEqual([]);
  });

  it('recusa data inválida e filtros que o resumo não tem', async () => {
    await expect(
      invalidFields(SalesDateRangeQueryDto, {
        to: '2026-02-30',
        paymentMethod: 'cash',
        limit: '5',
      }),
    ).resolves.toEqual(
      expect.arrayContaining(['to', 'paymentMethod', 'limit']),
    );
  });
});
