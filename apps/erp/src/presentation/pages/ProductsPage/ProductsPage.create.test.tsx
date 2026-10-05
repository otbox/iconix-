import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('ProductsPage — cadastro', () => {
  it('avisa "Produto cadastrado" quando o formulário fecha depois de salvar', async () => {
    const user = userEvent.setup();
    const { container } = render(<ProductsPage />);
    await screen.findByText(/Nenhum produto cadastrado ainda/);
    // A região do aviso já existe, vazia: o leitor de tela só anuncia a
    // mudança de uma região que ele já conhece.
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    const newProduct = screen.getByRole('button', { name: /Novo Produto/ });

    await user.click(newProduct);
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
    await user.type(screen.getByLabelText(/Preço de venda/), '19,90');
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
});
