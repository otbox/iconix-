import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateProductDto } from './create-product.dto.js';
import { UpdateProductDto } from './update-product.dto.js';

// O que a ValidationPipe global faz com o corpo multipart (tudo texto):
// transforma e valida. Os campos recusados viram o 400 da rota.
async function rejectedFields(
  type: typeof CreateProductDto | typeof UpdateProductDto,
  body: Record<string, unknown>,
): Promise<string[]> {
  const errors = await validate(plainToInstance(type, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

const createBody = {
  name: 'Pilha AA',
  category: 'Eletrônicos',
  basePrice: '1090',
};

describe('validação dos DTOs de produto', () => {
  describe('marca e detalhe', () => {
    it('aceitam até 60 caracteres no cadastro e na edição', async () => {
      const sixty = 'M'.repeat(60);
      expect(
        await rejectedFields(CreateProductDto, {
          ...createBody,
          brand: sixty,
          variant: sixty,
        }),
      ).toEqual([]);
      expect(
        await rejectedFields(UpdateProductDto, {
          brand: sixty,
          variant: sixty,
        }),
      ).toEqual([]);
    });

    it('viram null quando chegam vazios, e perdem os espaços das pontas', () => {
      const dto = plainToInstance(UpdateProductDto, {
        brand: '   ',
        variant: '  Longa Duração ',
      });
      expect(dto.brand).toBeNull();
      expect(dto.variant).toBe('Longa Duração');
    });

    it('recusam mais de 60 caracteres, citando o campo', async () => {
      const tooLong = 'M'.repeat(61);
      expect(
        await rejectedFields(CreateProductDto, {
          ...createBody,
          brand: tooLong,
        }),
      ).toEqual(['brand']);
      expect(
        await rejectedFields(UpdateProductDto, { variant: tooLong }),
      ).toEqual(['variant']);
    });
  });
});
