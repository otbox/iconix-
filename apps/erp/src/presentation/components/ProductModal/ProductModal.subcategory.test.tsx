import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import {
  fetchCategories,
  fetchCategoryList,
} from '../../../infrastructure/api/categoryApi.js';
import {
  createProduct,
  updateProduct,
} from '../../../infrastructure/api/productApi.js';
import { ProductModal } from './ProductModal.js';
import { prepareProductImage } from './productImage.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
}));

vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  fetchCategoryList: vi.fn(),
  fetchCategories: vi.fn(),
  createCategory: vi.fn(),
}));

// O jsdom não decodifica imagens: a foto passa como veio.
vi.mock('./productImage.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./productImage.js')>()),
  prepareProductImage: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(fetchCategories)
    .mockReset()
    .mockResolvedValue(['Cabos', 'Perfumes']);
  vi.mocked(fetchCategoryList)
    .mockReset()
    .mockResolvedValue([
      {
        id: 'c1',
        name: 'Cabos',
        subcategories: [
          { id: 's-iphone', name: 'iPhone' },
          { id: 's-typec', name: 'Type-C' },
        ],
      },
      { id: 'c2', name: 'Perfumes', subcategories: [] },
    ]);
  vi.mocked(createProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(updateProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(prepareProductImage)
    .mockReset()
    .mockImplementation(async (file) => file);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

const cabo: Product = {
  id: 'p1',
  code: 'Y5ZQC',
  name: 'Cabo USB-C 1m',
  category: 'Cabos',
  brand: null,
  variant: null,
  collection: null,
  highlights: [],
  subcategoryId: 's-typec',
  subcategory: 'Type-C',
  basePrice: 2990,
  pixDiscountPercent: 0,
  pixPrice: 2990,
  pixDiscountAmount: 0,
  costPrice: 1000,
  minStock: 0,
  description: null,
  barcode: null,
  imageUrl: 'http://localhost/cabo.png',
  imageKey: 'cabo.png',
  images: [],
  isActiveInCatalog: true,
  isFeatured: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

async function renderModal(product?: Product) {
  const view = render(
    <ProductModal product={product} onClose={() => {}} onSuccess={() => {}} />,
  );
  await screen.findByRole('option', { name: 'Perfumes' });
  return { user: userEvent.setup(), ...view };
}

async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement,
) {
  await user.type(screen.getByLabelText(/Nome \*/), 'Cabo Lightning');
  await user.type(screen.getByLabelText(/Preço no cartão/), '39,90');
  await user.upload(
    container.querySelector<HTMLInputElement>(
      'input[type="file"]:not([capture])',
    )!,
    new File(['foto'], 'cabo.png', { type: 'image/png' }),
  );
}

const categorySelect = () =>
  screen.getByRole('combobox', { name: /^Categoria/ });
const subcategorySelect = () =>
  screen.queryByRole('combobox', { name: 'Subcategoria' });

describe('ProductModal — subcategoria', () => {
  it('mostra só as subcategorias da categoria escolhida', async () => {
    const { user } = await renderModal();
    expect(subcategorySelect()).not.toBeInTheDocument();

    await user.selectOptions(categorySelect(), 'Cabos');

    const select = await screen.findByRole('combobox', {
      name: 'Subcategoria',
    });
    expect(
      Array.from(select.querySelectorAll('option')).map((o) => o.textContent),
    ).toEqual(['Sem subcategoria', 'iPhone', 'Type-C']);
  });

  it('cadastra o produto com a subcategoria escolhida', async () => {
    const { user, container } = await renderModal();
    await fillRequiredFields(user, container);
    await user.selectOptions(categorySelect(), 'Cabos');
    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Subcategoria' }),
      'iPhone',
    );

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'Cabos', subcategoryId: 's-iphone' }),
    );
  });

  it('cadastra só com a categoria quando nenhuma subcategoria é escolhida', async () => {
    const { user, container } = await renderModal();
    await fillRequiredFields(user, container);
    await user.selectOptions(categorySelect(), 'Cabos');
    await screen.findByRole('combobox', { name: 'Subcategoria' });

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    const [payload] = vi.mocked(createProduct).mock.calls[0];
    expect(payload.category).toBe('Cabos');
    expect(payload.subcategoryId).toBeUndefined();
  });

  it('categoria sem subcategoria não mostra o campo', async () => {
    const { user } = await renderModal();

    await user.selectOptions(categorySelect(), 'Perfumes');

    expect(subcategorySelect()).not.toBeInTheDocument();
  });

  it('na edição, trocar a categoria tira a subcategoria do produto', async () => {
    const { user } = await renderModal(cabo);
    expect(
      await screen.findByRole('combobox', { name: 'Subcategoria' }),
    ).toHaveValue('s-typec');

    await user.selectOptions(categorySelect(), 'Perfumes');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    expect(updateProduct).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({ category: 'Perfumes', subcategoryId: '' }),
    );
  });

  it('avisa quando as subcategorias não carregam, e tenta de novo', async () => {
    vi.mocked(fetchCategoryList)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce([
        {
          id: 'c1',
          name: 'Cabos',
          subcategories: [{ id: 's-typec', name: 'Type-C' }],
        },
      ]);
    const { user } = await renderModal();
    await user.selectOptions(categorySelect(), 'Cabos');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as subcategorias.',
    );
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('combobox', { name: 'Subcategoria' }),
    ).toBeInTheDocument();
  });
});
