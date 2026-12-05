import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import { fetchCategories } from '../../../infrastructure/api/categoryApi.js';
import {
  createProduct,
  updateProduct,
} from '../../../infrastructure/api/productApi.js';
import { ProductModal } from './ProductModal.js';
import { prepareProductImage } from './productImage.js';

// Chave "Destaque na vitrine" (#217): destaque manual, sem prazo.

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
}));

vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  // Lista com subcategorias, do campo de subcategoria: nenhuma aqui.
  fetchCategoryList: vi.fn(async () => []),
  fetchCategories: vi.fn(),
  createCategory: vi.fn(),
}));

// O jsdom não decodifica imagens: a foto passa como veio.
vi.mock('./productImage.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./productImage.js')>()),
  prepareProductImage: vi.fn(),
}));

const PRODUCT: Product = {
  id: 'f3b0c7a2-0000-4000-8000-000000000001',
  name: 'Café Especial',
  category: 'Alimentos',
  subcategoryId: null,
  subcategory: null,
  basePrice: 2190,
  pixDiscountPercent: 9.13,
  pixDiscountAmount: 200,
  pixPrice: 1990,
  costPrice: 1250,
  minStock: 0,
  description: 'Torra média',
  imageUrl: 'https://fotos.example/cafe.jpg',
  code: 'K7P2Q',
  barcode: null,
  imageKey: 'products/cafe.jpg',
  isActiveInCatalog: true,
  isFeatured: false,
  brand: null,
  variant: null,
  collection: null,
  highlights: [],
  images: [],
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-01T10:00:00.000Z',
};

const WARNING =
  'O produto está em destaque, mas não aparece no catálogo. Ligue "Aparece no catálogo" para ele entrar em "Destaques da Semana".';

beforeEach(() => {
  vi.mocked(fetchCategories)
    .mockReset()
    .mockResolvedValue(['Alimentos', 'Bebidas']);
  vi.mocked(updateProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(createProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(prepareProductImage)
    .mockReset()
    .mockImplementation(async (file) => file);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

async function renderModal(product?: Product) {
  const onClose = vi.fn();
  render(
    <ProductModal product={product} onClose={onClose} onSuccess={vi.fn()} />,
  );
  // A lista de categorias chega da API depois da abertura.
  await screen.findByRole('option', { name: 'Bebidas' });
  return { user: userEvent.setup(), onClose };
}

function getFeaturedSwitch() {
  return screen.getByRole('switch', { name: 'Destaque na vitrine' });
}

function getCatalogSwitch() {
  return screen.getByRole('switch', { name: 'Aparece no catálogo' });
}

function getSave() {
  return screen.getByRole('button', { name: /Salvar alterações/ });
}

describe('ProductModal — destaque na vitrine (edição)', () => {
  it('abre desligado, explica a chave e, ligado, o PATCH leva só o destaque', async () => {
    const { user } = await renderModal(PRODUCT);
    const featured = getFeaturedSwitch();
    expect(featured).not.toBeChecked();
    expect(featured).toHaveAccessibleDescription(
      'Ligado, o produto aparece em "Destaques da Semana" no catálogo.',
    );

    await user.click(featured);
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      isFeatured: true,
    });
  });

  it('desliga pelo teclado um produto em destaque', async () => {
    const { user } = await renderModal({ ...PRODUCT, isFeatured: true });
    const featured = getFeaturedSwitch();
    expect(featured).toBeChecked();

    featured.focus();
    await user.keyboard(' ');
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      isFeatured: false,
    });
  });

  it('ligar e desligar de novo não manda PATCH: salvar só fecha', async () => {
    const { user, onClose } = await renderModal(PRODUCT);

    await user.click(getFeaturedSwitch());
    await user.click(getFeaturedSwitch());
    await user.click(getSave());

    expect(updateProduct).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a chave mudada conta como alteração: fechar pergunta antes de descartar', async () => {
    const { user, onClose } = await renderModal(PRODUCT);
    await user.click(getFeaturedSwitch());

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(
      screen.getByRole('alertdialog', { name: 'Descartar as alterações?' }),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('avisa quando o produto fica em destaque com "Aparece no catálogo" desligado', async () => {
    const { user } = await renderModal({
      ...PRODUCT,
      isActiveInCatalog: false,
    });
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();

    await user.click(getFeaturedSwitch());
    expect(screen.getByText(WARNING)).toBeInTheDocument();
    expect(getFeaturedSwitch()).toHaveAccessibleDescription(
      expect.stringContaining('não aparece no catálogo'),
    );

    // Religado o catálogo, o aviso some.
    await user.click(getCatalogSwitch());
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  it('mostra no próprio campo o 400 que cita o destaque, e leva o foco até ele', async () => {
    vi.mocked(updateProduct).mockRejectedValue(
      new BackendRequestError(
        400,
        `/api/v1/products/${PRODUCT.id}`,
        'isFeatured must be a boolean value',
      ),
    );
    const { user } = await renderModal(PRODUCT);

    await user.click(getFeaturedSwitch());
    await user.click(getSave());

    const message =
      'O servidor não aceitou o destaque na vitrine. Ligue ou desligue a chave e salve de novo.';
    expect(await screen.findByText(message)).toBeInTheDocument();
    const featured = getFeaturedSwitch();
    expect(featured).toHaveFocus();
    expect(featured).toHaveAttribute('aria-invalid', 'true');
    expect(featured).toHaveAccessibleDescription(
      expect.stringContaining(message),
    );
    // Sem a mensagem geral: o aviso já está no campo.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Mexer na chave tira o aviso.
    await user.click(featured);
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });
});

describe('ProductModal — destaque na vitrine (cadastro)', () => {
  async function fillAndSave(
    user: ReturnType<typeof userEvent.setup>,
    turnOnFeatured: boolean,
  ) {
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    const gallery = document.querySelector<HTMLInputElement>(
      'input[type="file"]:not([capture])',
    )!;
    await user.upload(
      gallery,
      new File(['foto'], 'cafe.png', { type: 'image/png' }),
    );
    if (turnOnFeatured) await user.click(getFeaturedSwitch());
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));
  }

  it('cadastra em destaque com a chave ligada', async () => {
    const { user } = await renderModal();
    expect(getFeaturedSwitch()).not.toBeChecked();

    await fillAndSave(user, true);

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ isFeatured: true }),
    );
  });

  it('com a chave desligada, não manda o destaque', async () => {
    const { user } = await renderModal();

    await fillAndSave(user, false);

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ isFeatured: undefined }),
    );
  });
});
