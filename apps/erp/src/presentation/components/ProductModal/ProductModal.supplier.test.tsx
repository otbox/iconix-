import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { fetchCategories } from '../../../infrastructure/api/categoryApi.js';
import {
  createProduct,
  updateProduct,
} from '../../../infrastructure/api/productApi.js';
import { fetchSuppliers } from '../../../infrastructure/api/supplierApi.js';
import { ProductModal } from './ProductModal.js';
import { buildProductChanges, toProductFormText } from './productEdit.js';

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

vi.mock('../../../infrastructure/api/supplierApi.js', () => ({
  fetchSuppliers: vi.fn(),
}));

const PRODUCT: Product = {
  id: 'f3b0c7a2-0000-4000-8000-000000000001',
  name: 'Café Especial',
  category: 'Alimentos',
  subcategoryId: null,
  subcategory: null,
  brand: null,
  variant: null,
  collection: null,
  highlights: [],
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
  images: [],
  isActiveInCatalog: true,
  isFeatured: false,
  supplierId: 'sup-torra',
  supplierName: 'Torrefação',
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-01T10:00:00.000Z',
};

const SUPPLIERS = [
  { id: 'sup-eletro', name: 'Eletro Atacado', phone: null },
  { id: 'sup-torra', name: 'Torrefação', phone: '(27) 99999-0000' },
];

beforeEach(() => {
  vi.mocked(fetchCategories)
    .mockReset()
    .mockResolvedValue(['Alimentos', 'Bebidas']);
  vi.mocked(fetchSuppliers).mockReset().mockResolvedValue(SUPPLIERS);
  vi.mocked(updateProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(createProduct).mockReset();
});

async function renderEdit(product: Product = PRODUCT) {
  render(
    <ProductModal
      product={product}
      onClose={vi.fn()}
      onSuccess={vi.fn()}
      onProductGone={vi.fn()}
    />,
  );
  await screen.findByRole('option', { name: 'Eletro Atacado' });
  return userEvent.setup();
}

describe('ProductModal — fornecedor (#299)', () => {
  it('o fornecedor cadastrado fica disponível no produto', async () => {
    await renderEdit({ ...PRODUCT, supplierId: null, supplierName: null });

    const select = screen.getByLabelText(/Fornecedor/);
    expect(select).toHaveDisplayValue('Sem fornecedor');
    expect(
      screen.getByRole('option', { name: 'Torrefação' }),
    ).toBeInTheDocument();
  });

  it('o produto com fornecedor abre mostrando o fornecedor dele', async () => {
    await renderEdit();
    expect(screen.getByLabelText(/Fornecedor/)).toHaveDisplayValue(
      'Torrefação',
    );
  });

  it('trocar o fornecedor manda só o supplierId no PATCH', async () => {
    const user = await renderEdit();
    await user.selectOptions(
      screen.getByLabelText(/Fornecedor/),
      'Eletro Atacado',
    );
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    await waitFor(() =>
      expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
        supplierId: 'sup-eletro',
      }),
    );
  });

  it('sem a lista (falha ao carregar), o fornecedor atual continua escolhido', async () => {
    vi.mocked(fetchSuppliers).mockRejectedValue(new TypeError('offline'));
    render(
      <ProductModal
        product={PRODUCT}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onProductGone={vi.fn()}
      />,
    );
    expect(
      await screen.findByText('Não foi possível carregar os fornecedores.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Fornecedor/)).toHaveDisplayValue(
      'Torrefação',
    );
  });
});

describe('buildProductChanges — fornecedor', () => {
  const edited = () => ({
    name: PRODUCT.name,
    category: PRODUCT.category,
    subcategoryId: '',
    brand: '',
    variant: '',
    collection: '',
    highlights: [],
    basePrice: PRODUCT.basePrice,
    pixDiscountPercent: PRODUCT.pixDiscountPercent,
    costPrice: PRODUCT.costPrice,
    minStock: PRODUCT.minStock,
    barcode: '',
    description: PRODUCT.description ?? '',
    isActiveInCatalog: true,
    isFeatured: false,
    supplierId: toProductFormText(PRODUCT).supplierId,
    image: null,
  });

  it('sem trocar o fornecedor, nada vai no PATCH', () => {
    expect(buildProductChanges(PRODUCT, edited())).toEqual({});
  });

  it('tirar o fornecedor manda texto vazio, que o backend grava null', () => {
    expect(
      buildProductChanges(PRODUCT, { ...edited(), supplierId: '' }),
    ).toEqual({ supplierId: '' });
  });
});
