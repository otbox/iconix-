// Formatos e tamanho que o backend aceita na foto do produto
// (apps/backend/src/products/multer-options.ts).
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

// Lado maior da foto enviada. Sobra para a vitrine e a página do produto, e o
// JPEG resultante fica muito abaixo dos 5 MB, mesmo vindo de uma câmera de
// celular (12 MP ou mais, 8 MB ou mais por foto).
export const MAX_IMAGE_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;

export const NOT_AN_IMAGE_MESSAGE =
  'Este arquivo não é uma foto. Tire uma foto ou escolha uma imagem JPG, PNG ou WEBP.';
export const UNREADABLE_IMAGE_MESSAGE =
  'Não foi possível abrir esta foto. Tire outra foto ou escolha uma imagem JPG, PNG ou WEBP.';
export const IMAGE_TOO_LARGE_MESSAGE =
  'Esta foto continua grande demais mesmo reduzida. Tire outra foto ou escolha uma imagem menor.';

// Recusa da foto ainda no navegador, com uma mensagem pronta para a tela.
export class ProductImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProductImageError';
  }
}

// A <img> já aplica a rotação gravada pela câmera (EXIF): as medidas e o
// desenho no canvas saem com a foto em pé.
async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    // Formato que o navegador não abre, como o HEIC em boa parte dos Android.
    throw new ProductImageError(UNREADABLE_IMAGE_MESSAGE);
  } finally {
    // Depois de decodificada, a imagem não precisa mais da URL.
    URL.revokeObjectURL(url);
  }
}

function toJpegName(name: string): string {
  return `${name.replace(/\.[^.]*$/, '') || 'foto'}.jpg`;
}

/**
 * Confere a foto escolhida e, se preciso, reduz para o lado maior caber em
 * MAX_IMAGE_DIMENSION, em JPEG. Uma foto que já é pequena e está num formato
 * aceito volta como veio, sem perder qualidade.
 */
export async function prepareProductImage(file: File): Promise<File> {
  // Tipo vazio acontece com alguns seletores de arquivo do Android: nesse
  // caso quem decide é a tentativa de abrir a imagem.
  if (file.type && !file.type.startsWith('image/')) {
    throw new ProductImageError(NOT_AN_IMAGE_MESSAGE);
  }

  const image = await loadImage(file);
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const longestSide = Math.max(width, height);

  if (
    ACCEPTED_IMAGE_TYPES.includes(file.type) &&
    file.size <= MAX_IMAGE_SIZE_BYTES &&
    longestSide <= MAX_IMAGE_DIMENSION
  ) {
    return file;
  }

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / longestSide);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new ProductImageError(UNREADABLE_IMAGE_MESSAGE);

  // O JPEG não tem transparência: sem um fundo, o transparente de um PNG
  // ficaria preto.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  );
  // Sem blob: o celular não teve memória para gerar a foto reduzida.
  if (!blob) throw new ProductImageError(UNREADABLE_IMAGE_MESSAGE);
  if (blob.size > MAX_IMAGE_SIZE_BYTES) {
    throw new ProductImageError(IMAGE_TOO_LARGE_MESSAGE);
  }

  return new File([blob], toJpegName(file.name), {
    type: 'image/jpeg',
    lastModified: file.lastModified,
  });
}
