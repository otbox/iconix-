import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Product,
  ProductImage,
} from '../../../domain/product/product.types.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import {
  addProductImage,
  deleteProductImage,
} from '../../../infrastructure/api/productApi.js';
import { ExtraPhotos } from './ExtraPhotos.js';
import { prepareProductImage } from './productImage.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  addProductImage: vi.fn(),
  deleteProductImage: vi.fn(),
}));

// O jsdom não decodifica imagens: a foto passa como veio.
vi.mock('./productImage.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./productImage.js')>()),
  prepareProductImage: vi.fn(),
}));

const MAIN: ProductImage = {
  id: null,
  url: 'https://fotos.example/principal.jpg',
  isMain: true,
};

function extra(n: number): ProductImage {
  return {
    id: `foto-${n}`,
    url: `https://fotos.example/${n}.jpg`,
    isMain: false,
  };
}

function product(extras: ProductImage[] = []): Product {
  return {
    id: 'f3b0c7a2-0000-4000-8000-000000000001',
    code: 'K7P2Q',
    name: 'Caixinha de Som',
    category: 'Eletrônicos',
    subcategoryId: null,
    subcategory: null,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    basePrice: 2190,
    pixDiscountPercent: 0,
    pixDiscountAmount: 0,
    pixPrice: 2190,
    costPrice: 0,
    minStock: 0,
    description: null,
    barcode: null,
    imageUrl: MAIN.url,
    imageKey: 'products/principal.jpg',
    images: [MAIN, ...extras],
    isActiveInCatalog: true,
    isFeatured: false,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
  };
}

beforeEach(() => {
  vi.mocked(addProductImage).mockReset();
  vi.mocked(deleteProductImage).mockReset().mockResolvedValue();
  vi.mocked(prepareProductImage)
    .mockReset()
    .mockImplementation(async (file) => file);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:extra');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

function renderPhotos(extras: ProductImage[] = []) {
  const onChange = vi.fn();
  const view = render(
    <ExtraPhotos product={product(extras)} onChange={onChange} />,
  );
  return { user: userEvent.setup(), onChange, ...view };
}

function chooseFile(container: HTMLElement) {
  return container.querySelector<HTMLInputElement>('input[type="file"]')!;
}

const PHOTO = new File(['x'], 'nova.png', { type: 'image/png' });

function thumbs() {
  return within(
    screen.getByRole('list', { name: 'Fotos do produto' }),
  ).getAllByRole('img');
}

describe('ExtraPhotos', () => {
  it('mostra a principal primeiro, sem botão de remover', () => {
    renderPhotos([extra(2)]);

    expect(thumbs().map((img) => img.getAttribute('alt'))).toEqual([
      'Foto principal',
      'Foto 2',
    ]);
    expect(
      screen.queryByRole('button', { name: /Remover foto 1$/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remover foto 2' }),
    ).toBeInTheDocument();
  });

  it('envia a foto escolhida, mostra "Enviando..." na miniatura e avisa a página', async () => {
    let resolve!: (value: Product) => void;
    vi.mocked(addProductImage).mockReturnValueOnce(
      new Promise((r) => (resolve = r)),
    );
    const { user, container, onChange } = renderPhotos();

    await user.upload(chooseFile(container), PHOTO);

    expect(await screen.findByText('Enviando...')).toBeInTheDocument();
    expect(prepareProductImage).toHaveBeenCalledWith(PHOTO);
    resolve(product([extra(2)]));
    expect(await screen.findByAltText('Foto 2')).toBeInTheDocument();
    expect(screen.queryByText('Enviando...')).not.toBeInTheDocument();
    expect(addProductImage).toHaveBeenCalledWith(
      'f3b0c7a2-0000-4000-8000-000000000001',
      PHOTO,
    );
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('remove só depois de confirmar', async () => {
    const { user, onChange } = renderPhotos([extra(2), extra(3)]);

    await user.click(screen.getByRole('button', { name: 'Remover foto 2' }));
    expect(deleteProductImage).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Manter' }));
    expect(thumbs()).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: 'Remover foto 2' }));
    await user.click(screen.getByRole('button', { name: 'Remover' }));

    expect(deleteProductImage).toHaveBeenCalledWith(
      'f3b0c7a2-0000-4000-8000-000000000001',
      'foto-2',
    );
    expect(await screen.findByAltText('Foto 2')).toHaveAttribute(
      'src',
      'https://fotos.example/3.jpg',
    );
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('desliga "Adicionar foto" com 5 fotos, contando a principal', () => {
    renderPhotos([extra(2), extra(3), extra(4), extra(5)]);

    expect(
      screen.getByRole('button', { name: 'Adicionar foto' }),
    ).toBeDisabled();
    expect(screen.getByText(/Limite de 5 fotos atingido/)).toBeInTheDocument();
  });

  it.each([
    [413, /foto é grande demais.*até 5 MB/],
    [415, /formato da foto.*JPG, PNG ou WEBP/],
    [400, /já tem 5 fotos, o limite/],
  ])('mostra a mensagem do cadastro no erro %i', async (status, message) => {
    vi.mocked(addProductImage).mockRejectedValueOnce(
      new BackendRequestError(status, '/api/v1/products/x/images'),
    );
    const { user, container, onChange } = renderPhotos();

    await user.upload(chooseFile(container), PHOTO);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(thumbs()).toHaveLength(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('avisa quando a remoção falha e mantém a foto', async () => {
    vi.mocked(deleteProductImage).mockRejectedValueOnce(
      new BackendRequestError(500, '/api/v1/products/x/images/foto-2'),
    );
    const { user } = renderPhotos([extra(2)]);

    await user.click(screen.getByRole('button', { name: 'Remover foto 2' }));
    await user.click(screen.getByRole('button', { name: 'Remover' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível remover a foto',
    );
    expect(thumbs()).toHaveLength(2);
  });
});
