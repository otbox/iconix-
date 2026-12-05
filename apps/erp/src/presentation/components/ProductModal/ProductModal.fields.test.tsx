import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import { fetchCategories } from '../../../infrastructure/api/categoryApi.js';
import { updateProduct } from '../../../infrastructure/api/productApi.js';
import { ProductModal } from './ProductModal.js';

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

// Marca, detalhe, coleção e características no formulário (#216 e #220).
const PRODUCT: Product = {
  id: 'f3b0c7a2-0000-4000-8000-000000000001',
  name: 'Caixinha de Som BT',
  category: 'Alimentos',
  subcategoryId: null,
  subcategory: null,
  brand: 'PulseTech',
  variant: null,
  collection: 'Coleção Essencial',
  highlights: ['Bluetooth 5.0', 'Bateria 8h'],
  basePrice: 2190,
  pixDiscountPercent: 9.13,
  pixDiscountAmount: 200,
  pixPrice: 1990,
  costPrice: 1250,
  minStock: 0,
  description: null,
  imageUrl: 'https://fotos.example/som.jpg',
  code: 'K7P2Q',
  barcode: null,
  imageKey: 'products/som.jpg',
  images: [],
  isActiveInCatalog: true,
  isFeatured: false,
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-01T10:00:00.000Z',
};

beforeEach(() => {
  vi.mocked(fetchCategories)
    .mockReset()
    .mockResolvedValue(['Alimentos', 'Bebidas']);
  vi.mocked(updateProduct)
    .mockReset()
    .mockResolvedValue({} as never);
});

async function renderEdit(product: Product = PRODUCT) {
  const onClose = vi.fn();
  render(
    <ProductModal product={product} onClose={onClose} onSuccess={vi.fn()} />,
  );
  await screen.findByRole('option', { name: 'Bebidas' });
  return { user: userEvent.setup(), onClose };
}

function save() {
  return screen.getByRole('button', { name: /Salvar alterações/ });
}

function highlightInputs() {
  return within(
    screen.getByRole('group', { name: 'Características' }),
  ).queryAllByRole('textbox');
}

describe('ProductModal — marca, detalhe, coleção e características', () => {
  it('abre com os valores do produto e os contadores', async () => {
    await renderEdit();

    expect(screen.getByLabelText('Marca')).toHaveValue('PulseTech');
    expect(screen.getByLabelText('Detalhe')).toHaveValue('');
    expect(screen.getByLabelText('Coleção')).toHaveValue('Coleção Essencial');
    expect(screen.getByText('9 de 60 caracteres')).toBeInTheDocument();
    expect(
      highlightInputs().map((input) => input.getAttribute('value')),
    ).toEqual(['Bluetooth 5.0', 'Bateria 8h']);
  });

  it('o PATCH leva só o detalhe novo', async () => {
    const { user } = await renderEdit();

    await user.type(screen.getByLabelText('Detalhe'), '10W RMS');
    await user.click(save());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      variant: '10W RMS',
    });
  });

  it('adiciona, reordena e remove características; a linha vazia não vai', async () => {
    const { user } = await renderEdit();

    await user.click(
      screen.getByRole('button', { name: 'Adicionar característica' }),
    );
    // A linha nova recebe o foco.
    expect(highlightInputs()[2]).toHaveFocus();
    await user.keyboard('IPX5');
    await user.click(
      screen.getByRole('button', { name: 'Subir característica 3' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Remover característica 1' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Adicionar característica' }),
    );
    await user.click(save());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      highlights: ['IPX5', 'Bateria 8h'],
    });
  });

  it('apagar a coleção e todas as características envia vazio e lista vazia', async () => {
    const { user } = await renderEdit();

    await user.clear(screen.getByLabelText('Coleção'));
    await user.click(
      screen.getByRole('button', { name: 'Remover característica 2' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Remover característica 1' }),
    );
    await user.click(save());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      collection: '',
      highlights: [],
    });
  });

  it('desliga "Adicionar característica" ao chegar em 6', async () => {
    const { user } = await renderEdit({
      ...PRODUCT,
      highlights: ['a', 'b', 'c', 'd', 'e'],
    });
    const add = screen.getByRole('button', {
      name: 'Adicionar característica',
    });

    expect(add).toBeEnabled();
    await user.click(add);
    expect(add).toBeDisabled();
    expect(highlightInputs()).toHaveLength(6);
  });

  it('pergunta antes de descartar uma característica editada', async () => {
    const { user, onClose } = await renderEdit();

    await user.type(highlightInputs()[0], ' estável');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(/Descartar/, { selector: 'h2' })).toBeVisible();
  });

  it('com o 400 da coleção, o aviso fica no campo e o foco vai até ele', async () => {
    vi.mocked(updateProduct).mockRejectedValueOnce(
      new BackendRequestError(
        400,
        '/api/v1/products',
        'collection must be shorter than or equal to 60 characters',
      ),
    );
    const { user } = await renderEdit();

    await user.type(screen.getByLabelText('Coleção'), ' 2026');
    await user.click(save());

    const field = screen.getByLabelText('Coleção');
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.getByText(/O servidor não aceitou a coleção/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('com o 400 da marca, o aviso fica na marca', async () => {
    vi.mocked(updateProduct).mockRejectedValueOnce(
      new BackendRequestError(
        400,
        '/api/v1/products',
        'brand must be shorter than or equal to 60 characters',
      ),
    );
    const { user } = await renderEdit();

    await user.type(screen.getByLabelText('Marca'), 'X');
    await user.click(save());

    expect(screen.getByLabelText('Marca')).toHaveFocus();
    expect(
      screen.getByText(/O servidor não aceitou a marca/),
    ).toBeInTheDocument();
  });
});
