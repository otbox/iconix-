import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { CatalogProduct } from '../../types.js';
import { ProductCard } from './ProductCard.js';

// Categoria do enum do backend (PRODUCT_CATEGORIES) e id no formato UUID.
const watch: CatalogProduct = {
  id: 'f3b1c2d4-0000-4000-8000-000000000065',
  name: 'Relógio Simples',
  category: 'Outros',
  sellingPrice: 6500,
  description: 'Relógio de pulso analógico.',
  imageUrl: 'https://cdn.test/relogio.jpg',
};

function renderCard(
  product: CatalogProduct,
  { isInCart = false, onToggleCart = vi.fn() } = {},
) {
  render(
    <MemoryRouter>
      <ProductCard
        product={product}
        isInCart={isInCart}
        onToggleCart={onToggleCart}
      />
    </MemoryRouter>,
  );
  return { onToggleCart };
}

describe('ProductCard', () => {
  it('shows the photo, name, category and price without any interaction', () => {
    renderCard(watch);

    expect(
      screen.getByRole('img', { name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Outros')).toBeInTheDocument();
    expect(screen.getByText(/R\$\s65,00/)).toBeInTheDocument();
  });

  it('links to the product page', () => {
    renderCard(watch);

    expect(
      screen.getByRole('link', { name: 'Relógio Simples' }),
    ).toHaveAttribute('href', `/produtos/${watch.id}`);
  });

  it('asks to add the product to the cart when it is not there yet', async () => {
    const user = userEvent.setup();
    const { onToggleCart } = renderCard(watch);

    await user.click(
      screen.getByRole('button', {
        name: 'Adicionar Relógio Simples ao carrinho',
      }),
    );

    expect(onToggleCart).toHaveBeenCalledWith(watch);
  });

  it('offers to remove the product when it is already in the cart', () => {
    renderCard(watch, { isInCart: true });

    expect(
      screen.getByRole('button', {
        name: 'Remover Relógio Simples do carrinho',
      }),
    ).toBeInTheDocument();
  });

  it('shows the default image for a product without photo', () => {
    renderCard({ ...watch, imageUrl: null });

    expect(
      screen.getByRole('img', { name: 'Relógio Simples (sem foto)' }),
    ).toBeInTheDocument();
  });
});
