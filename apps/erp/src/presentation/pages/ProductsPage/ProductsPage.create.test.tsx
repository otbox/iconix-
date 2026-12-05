import { MemoryRouter } from 'react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { fetchCategories } from '../../../infrastructure/api/categoryApi.js';
import {
  createProduct,
  fetchProducts,
} from '../../../infrastructure/api/productApi.js';
import { prepareProductImage } from '../../components/ProductModal/productImage.js';
import { ProductsPage } from './ProductsPage.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  fetchProducts: vi.fn(),
  createProduct: vi.fn(),
}));

vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  // Lista com subcategorias, do campo de subcategoria: nenhuma aqui.
  fetchCategoryList: vi.fn(async () => []),
  fetchCategories: vi.fn(),
  createCategory: vi.fn(),
}));

// O jsdom não decodifica imagens: a foto passa como veio.
vi.mock('../../components/ProductModal/productImage.js', async (original) => ({
  ...(await original<
    typeof import('../../components/ProductModal/productImage.js')
  >()),
  prepareProductImage: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(fetchProducts).mockReset().mockResolvedValue([]);
  vi.mocked(fetchCategories).mockReset().mockResolvedValue(['Alimentos']);
  vi.mocked(createProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(prepareProductImage)
    .mockReset()
    .mockImplementation(async (file) => file);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

function product(name: string, day: number): Product {
  const createdAt = `2026-10-${String(day).padStart(2, '0')}T10:00:00.000Z`;
  return {
    id: `id-${name}`,
    name,
    category: 'Alimentos',
    subcategoryId: null,
    subcategory: null,
    basePrice: 2190,
    pixDiscountPercent: 9.13,
    pixDiscountAmount: 200,
    pixPrice: 1990,
    costPrice: 0,
    minStock: 0,
    description: null,
    imageUrl: `https://fotos.example/${day}.jpg`,
    code: 'K7P2Q',
    barcode: null,
    imageKey: `products/${day}.jpg`,
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    createdAt,
    updatedAt: createdAt,
  };
}

async function fillAndSave(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement,
  name: string,
) {
  await user.type(screen.getByLabelText(/Nome/), name);
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
  await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
  await user.upload(
    container.querySelector<HTMLInputElement>(
      'input[type="file"]:not([capture])',
    )!,
    new File(['foto'], 'foto.png', { type: 'image/png' }),
  );
  await user.click(screen.getByRole('button', { name: /Salvar produto/ }));
}

describe('ProductsPage — cadastro', () => {
  it('avisa "Produto cadastrado" quando o formulário fecha depois de salvar', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await screen.findByText(/Nenhum produto cadastrado ainda/);
    // A região do aviso já existe, vazia: o leitor de tela só anuncia a
    // mudança de uma região que ele já conhece.
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    const newProduct = screen.getByRole('button', { name: /Novo Produto/ });

    await user.click(newProduct);
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.upload(
      container.querySelector<HTMLInputElement>(
        'input[type="file"]:not([capture])',
      )!,
      new File(['foto'], 'cafe.png', { type: 'image/png' }),
    );
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(status).toHaveTextContent('Produto cadastrado');
    expect(newProduct).toHaveFocus();
    // A listagem é buscada de novo para trazer o produto novo.
    expect(fetchProducts).toHaveBeenCalledTimes(2);
  });

  it('volta para a página 1, onde o produto novo aparece', async () => {
    // Sete produtos: com seis por página, a página 2 tem só o mais antigo.
    const products = [1, 2, 3, 4, 5, 6, 7].map((day) =>
      product(`Produto ${day}`, day),
    );
    vi.mocked(fetchProducts).mockResolvedValue(products);
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await screen.findByText('Produto 7');
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.getByText(/Exibindo 7 a 7 de 7 produtos/)).toBeVisible();

    vi.mocked(fetchProducts).mockResolvedValue([
      ...products,
      product('Café novo', 8),
    ]);
    await user.click(screen.getByRole('button', { name: /Novo Produto/ }));
    await fillAndSave(user, container, 'Café novo');

    expect(
      await screen.findByText(/Exibindo 1 a 6 de 8 produtos/),
    ).toBeVisible();
    expect(
      within(screen.getAllByRole('row')[1]).getByText('Café novo'),
    ).toBeVisible();
  });
});
