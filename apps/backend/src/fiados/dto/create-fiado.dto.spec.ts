import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateFiadoDto } from './create-fiado.dto.js';

async function errorsFor(body: Record<string, unknown>): Promise<string[]> {
  const dto = plainToInstance(CreateFiadoDto, body);
  const errors = await validate(dto);
  return errors.map((error) => error.property);
}

const VALID = {
  customerName: 'Dona Maria',
  amount: 4590,
  dueDate: '2026-11-25',
};

describe('CreateFiadoDto', () => {
  it('aceita nome, valor e data, com observação opcional', async () => {
    await expect(errorsFor(VALID)).resolves.toEqual([]);
    await expect(errorsFor({ ...VALID, note: 'Pão e leite' })).resolves.toEqual(
      [],
    );
  });

  it.each([0, -100])(
    'recusa valor %s (menor ou igual a zero)',
    async (amount) => {
      await expect(errorsFor({ ...VALID, amount })).resolves.toEqual([
        'amount',
      ]);
    },
  );

  it('recusa valor com centavos quebrados', async () => {
    await expect(errorsFor({ ...VALID, amount: 10.5 })).resolves.toEqual([
      'amount',
    ]);
  });

  it('recusa nome só com espaços', async () => {
    await expect(errorsFor({ ...VALID, customerName: '   ' })).resolves.toEqual(
      ['customerName'],
    );
  });

  it.each(['25/11/2026', '2026-02-30', '2026-11-25T10:00:00Z'])(
    'recusa a data %s',
    async (dueDate) => {
      await expect(errorsFor({ ...VALID, dueDate })).resolves.toEqual([
        'dueDate',
      ]);
    },
  );
});
