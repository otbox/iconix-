import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateProductDto } from './create-product.dto.js';
import { UpdateProductDto } from './update-product.dto.js';

// O multipart manda tudo como texto: o destaque chega "true"/"false", como o
// isActiveInCatalog, e qualquer outro valor vira 400 citando o campo.
async function validateFeatured(
  type: typeof CreateProductDto | typeof UpdateProductDto,
  body: Record<string, unknown>,
): Promise<{ fields: string[]; isFeatured: boolean | undefined }> {
  const dto = plainToInstance(type, body);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return {
    fields: errors.map((error) => error.property),
    isFeatured: dto.isFeatured,
  };
}

const createBody = {
  name: 'Pilha AA',
  category: 'Eletrônicos',
  basePrice: '1090',
};

describe('destaque na vitrine (isFeatured) nos DTOs de produto', () => {
  it.each([
    ['"true"', 'true', true],
    ['"false"', 'false', false],
  ])('aceita %s no cadastro e na edição', async (_, text, expected) => {
    expect(
      await validateFeatured(CreateProductDto, {
        ...createBody,
        isFeatured: text,
      }),
    ).toEqual({ fields: [], isFeatured: expected });
    expect(
      await validateFeatured(UpdateProductDto, { isFeatured: text }),
    ).toEqual({ fields: [], isFeatured: expected });
  });

  it('é opcional: sem ele o cadastro passa e o campo fica de fora', async () => {
    expect(await validateFeatured(CreateProductDto, createBody)).toEqual({
      fields: [],
      isFeatured: undefined,
    });
  });

  it.each([['sim'], ['1'], ['TRUE'], ['']])(
    'recusa "%s", citando o campo',
    async (text) => {
      const created = await validateFeatured(CreateProductDto, {
        ...createBody,
        isFeatured: text,
      });
      expect(created.fields).toEqual(['isFeatured']);
      const updated = await validateFeatured(UpdateProductDto, {
        isFeatured: text,
      });
      expect(updated.fields).toEqual(['isFeatured']);
    },
  );
});
