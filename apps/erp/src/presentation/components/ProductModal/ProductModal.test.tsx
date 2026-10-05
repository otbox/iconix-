import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import * as productApi from '../../../infrastructure/api/productApi.js';
import { ProductModal } from './ProductModal.js';

const baseProduct: Product = {
  id: 'prod-1',
  name: 'Café Especial',
  category: 'Alimentos',
  sellingPrice: 1990,
  costPrice: 900,
  description: 'Torrado médio',
  imageUrl: 'http://localhost:9000/iconix-product-images/cafe.png',
  imageKey: 'cafe.png',
  isActiveInCatalog: true,
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
};

describe('ProductModal edit mode', () => {
  it('opens prefilled as Editar produto with catalog toggle', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    const updateSpy = vi.spyOn(productApi, 'updateProduct').mockResolvedValue({
      ...baseProduct,
      sellingPrice: 2590,
      isActiveInCatalog: false,
    });

    render(
      <ProductModal
        product={baseProduct}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Editar produto' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nome/)).toHaveValue('Café Especial');
    expect(screen.getByLabelText(/^Preço de venda/)).toHaveValue(19.9);
    expect(screen.getByLabelText('Aparece no catálogo')).toBeChecked();
    expect(screen.getByAltText('Preview')).toHaveAttribute(
      'src',
      baseProduct.imageUrl,
    );

    await user.click(screen.getByLabelText('Aparece no catálogo'));
    await user.clear(screen.getByLabelText(/^Preço de venda/));
    await user.type(screen.getByLabelText(/^Preço de venda/), '25.90');
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    const [, payload] = updateSpy.mock.calls[0]!;
    expect(payload).toMatchObject({
      name: 'Café Especial',
      category: 'Alimentos',
      sellingPrice: 2590,
      isActiveInCatalog: false,
    });
    expect(payload.image).toBeUndefined();
    expect(onSuccess).toHaveBeenCalledWith('Produto atualizado');
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps current photo when saving without a new image file', async () => {
    const user = userEvent.setup();
    const updateSpy = vi
      .spyOn(productApi, 'updateProduct')
      .mockResolvedValue(baseProduct);

    render(
      <ProductModal
        product={baseProduct}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    expect(updateSpy.mock.calls[0]![1].image).toBeUndefined();
  });
});
