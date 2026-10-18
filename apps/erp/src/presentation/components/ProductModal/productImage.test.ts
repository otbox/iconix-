import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IMAGE_TOO_LARGE_MESSAGE,
  MAX_IMAGE_SIZE_BYTES,
  NOT_AN_IMAGE_MESSAGE,
  prepareProductImage,
  ProductImageError,
  UNREADABLE_IMAGE_MESSAGE,
} from './productImage.js';

const MB = 1024 * 1024;

// O jsdom não decodifica imagens: a imagem falsa só informa as medidas que o
// navegador leria da foto, ou falha como o HEIC num Android.
function stubImage(width: number, height: number, { fails = false } = {}) {
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      naturalWidth = width;
      naturalHeight = height;
      decode() {
        return fails
          ? Promise.reject(new Error('EncodingError'))
          : Promise.resolve();
      }
    },
  );
}

// Nem desenha: o canvas falso devolve um JPEG do tamanho pedido e guarda as
// medidas usadas.
function stubCanvas(outputSize = 400 * 1024) {
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  const toBlob = vi
    .spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementation((callback, type) => {
      callback(new Blob([new Uint8Array(outputSize)], { type }));
    });
  return { context, toBlob };
}

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:foto');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('prepareProductImage', () => {
  it('reduz uma foto de 8 MB da câmera para 1600px em JPEG, abaixo de 5 MB', async () => {
    stubImage(4000, 3000);
    const { context, toBlob } = stubCanvas();
    const photo = new File([new Uint8Array(8 * MB)], 'IMG_0001.jpg', {
      type: 'image/jpeg',
    });

    const result = await prepareProductImage(photo);

    expect(context.drawImage).toHaveBeenCalledWith(
      expect.anything(),
      0,
      0,
      1600,
      1200,
    );
    expect(toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      'image/jpeg',
      expect.any(Number),
    );
    expect(result).toMatchObject({ name: 'IMG_0001.jpg', type: 'image/jpeg' });
    expect(result.size).toBeLessThanOrEqual(MAX_IMAGE_SIZE_BYTES);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto');
  });

  it('mantém a proporção de uma foto em pé', async () => {
    stubImage(3000, 4000);
    const { context } = stubCanvas();

    await prepareProductImage(
      new File(['foto'], 'foto.jpg', { type: 'image/jpeg' }),
    );

    expect(context.drawImage).toHaveBeenCalledWith(
      expect.anything(),
      0,
      0,
      1200,
      1600,
    );
  });

  it('converte para JPEG, sem aumentar, um formato que o backend não aceita', async () => {
    stubImage(800, 600);
    const { context } = stubCanvas(100 * 1024);

    const result = await prepareProductImage(
      new File(['heic'], 'foto.heic', { type: 'image/heic' }),
    );

    expect(result).toMatchObject({ name: 'foto.jpg', type: 'image/jpeg' });
    expect(context.drawImage).toHaveBeenCalledWith(
      expect.anything(),
      0,
      0,
      800,
      600,
    );
  });

  it('devolve como veio uma foto pequena num formato aceito', async () => {
    stubImage(1200, 900);
    const { toBlob } = stubCanvas();
    const photo = new File(['png'], 'foto.png', { type: 'image/png' });

    await expect(prepareProductImage(photo)).resolves.toBe(photo);
    expect(toBlob).not.toHaveBeenCalled();
  });

  it('recusa um arquivo que não é imagem sem tentar abri-lo', async () => {
    const pdf = new File(['%PDF'], 'nota.pdf', { type: 'application/pdf' });

    const result = prepareProductImage(pdf);

    await expect(result).rejects.toBeInstanceOf(ProductImageError);
    await expect(result).rejects.toThrow(NOT_AN_IMAGE_MESSAGE);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('pede outra foto quando o navegador não abre o formato', async () => {
    stubImage(0, 0, { fails: true });
    // Alguns seletores do Android entregam o HEIC sem tipo.
    const heic = new File(['heic'], 'foto.heic', { type: '' });

    await expect(prepareProductImage(heic)).rejects.toThrow(
      UNREADABLE_IMAGE_MESSAGE,
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto');
  });

  it('recusa a foto que nem reduzida cabe em 5 MB', async () => {
    stubImage(4000, 3000);
    stubCanvas(6 * MB);

    await expect(
      prepareProductImage(
        new File(['foto'], 'foto.jpg', { type: 'image/jpeg' }),
      ),
    ).rejects.toThrow(IMAGE_TOO_LARGE_MESSAGE);
  });
});
