import { describe, expect, it } from 'vitest';
import { BackendRequestError } from '../../infrastructure/api/backendApi.js';
import { describeProductSaveError } from './productSaveError.js';

const FALLBACK = 'Erro ao cadastrar produto.';

function backendError(status: number, detail?: string) {
  return new BackendRequestError(status, '/api/v1/products', detail);
}

describe('describeProductSaveError', () => {
  it('diz que a foto é grande demais no 413', () => {
    expect(
      describeProductSaveError(backendError(413, 'File too large'), FALLBACK),
    ).toMatch(/foto é grande demais.*até 5 MB/);
  });

  it('pede outro formato de foto no 415', () => {
    expect(
      describeProductSaveError(
        backendError(415, 'image deve ser um dos formatos: image/jpeg'),
        FALLBACK,
      ),
    ).toMatch(/formato da foto.*JPG, PNG ou WEBP/);
  });

  it('cita, em português, o campo recusado no 400', () => {
    const message = describeProductSaveError(
      backendError(400, 'cashPrice must be a positive number'),
      FALLBACK,
    );

    expect(message).toBe(
      'O servidor não aceitou o campo Preço Pix/dinheiro. Confira o valor e tente novamente.',
    );
  });

  it('junta os campos quando o 400 cita mais de um', () => {
    expect(
      describeProductSaveError(
        backendError(
          400,
          'name should not be empty category inválida. costPrice must not be less than 0',
        ),
        FALLBACK,
      ),
    ).toContain('os campos Nome, Categoria e Preço de custo');
  });

  it('diz qual categoria o servidor recusou e pede outra da lista', () => {
    const message = describeProductSaveError(
      backendError(
        400,
        'category deve ser uma das seguintes opções: Alimentos, Bebidas',
      ),
      FALLBACK,
      'Tênis',
    );

    expect(message).toBe(
      'A categoria "Tênis" ainda não está disponível no servidor. Escolha outra categoria da lista para salvar o produto.',
    );
  });

  it('não repete o texto do backend quando o 400 não cita um campo conhecido', () => {
    const message = describeProductSaveError(
      backendError(400, 'property foo should not exist'),
      FALLBACK,
    );

    expect(message).toBe(
      'O servidor recusou os dados do produto. Confira os campos e tente novamente.',
    );
  });

  it('avisa da conexão quando a requisição nem chega ao servidor', () => {
    expect(
      describeProductSaveError(new TypeError('Failed to fetch'), FALLBACK),
    ).toMatch(/falar com o servidor/);
  });

  it('usa a mensagem padrão nos outros erros', () => {
    expect(describeProductSaveError(backendError(500), FALLBACK)).toBe(
      FALLBACK,
    );
  });

  it('diz que o código de barras já é de outro produto no 409', () => {
    expect(
      describeProductSaveError(
        backendError(409, 'barcode já cadastrado em outro produto.'),
        FALLBACK,
      ),
    ).toMatch(/^Já existe outro produto com este código de barras\./);
  });

  it('cita o código de barras recusado no 400', () => {
    expect(
      describeProductSaveError(
        backendError(400, 'barcode must be a valid EAN/GTIN barcode'),
        FALLBACK,
      ),
    ).toContain('o campo Código de barras (EAN)');
  });
});
