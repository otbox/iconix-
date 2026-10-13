import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { clearFavoritesCache } from '../../../favorites/useFavoriteProduct.js';
import type { CatalogProduct } from '../../types.js';
import { ProductCard } from './ProductCard.js';

// Categoria do enum do backend (PRODUCT_CATEGORIES) e id no formato UUID.
const watch: CatalogProduct = {
  id: 'f3b1c2d4-0000-4000-8000-000000000065',
  name: 'Relógio Simples',
  category: 'Outros',
  cashPrice: 6500,
  cardPrice: 7150,
  description: 'Relógio de pulso analógico.',
  imageUrl: 'https://cdn.test/relogio.jpg',
};

// Exemplo provisório do Figma (placeholders/): preço original de R$ 49,90.
const charger: CatalogProduct = {
  id: 'f3b1c2d4-0000-4000-8000-000000000066',
  name: 'Carregador Rápido',
  category: 'Eletrônicos',
  cashPrice: 3990,
  cardPrice: 4389,
  description: null,
  imageUrl: 'https://cdn.test/carregador.jpg',
};

function renderCard(
  product: CatalogProduct,
  { isInCart = false, onToggleCart = vi.fn() } = {},
) {
  const { unmount } = render(
    <MemoryRouter>
      <ProductCard
        product={product}
        isInCart={isInCart}
        onToggleCart={onToggleCart}
      />
    </MemoryRouter>,
  );
  return { onToggleCart, unmount };
}

function getCartButton(productName: string): HTMLElement {
  return screen.getByRole('button', {
    name: `Adicionar ${productName} ao carrinho`,
  });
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

  it('shows no promotion and keeps the gray cart button for a regular product', () => {
    renderCard(watch);

    expect(screen.queryByText('Promo')).not.toBeInTheDocument();
    expect(screen.getByText(/R\$\s65,00/).closest('p')).toHaveTextContent(
      /^R\$\s65,00$/,
    );
    expect(getCartButton('Relógio Simples').className).not.toMatch(/onSale/);
  });

  it('shows the "Carregador Rápido" on sale, from R$ 49,90 for R$ 39,90', () => {
    renderCard(charger);

    expect(screen.getByText('Promo')).toBeInTheDocument();
    const originalPrice = screen.getByText(/R\$\s49,90/);
    // <s>: o preço antigo aparece riscado.
    expect(originalPrice.tagName).toBe('S');
    expect(screen.getByText(/R\$\s39,90/)).toBeInTheDocument();
    expect(getCartButton('Carregador Rápido').className).toMatch(/onSale/);
  });

  it('reads the old and the current price to screen readers', () => {
    renderCard(charger);

    expect(screen.getByText(/R\$\s49,90/).closest('p')).toHaveTextContent(
      /^de R\$\s49,90 por R\$\s39,90$/,
    );
  });

  it('shows no promotion when the original price is not above the selling price', () => {
    renderCard({ ...charger, cashPrice: 4990 });

    expect(screen.queryByText('Promo')).not.toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s49,90/)).toHaveLength(1);
    expect(getCartButton('Carregador Rápido').className).not.toMatch(/onSale/);
  });

  it('keeps the product marked as favorite after reloading the page', async () => {
    const user = userEvent.setup();
    const { unmount } = renderCard(watch);
    const heart = screen.getByRole('button', {
      name: 'Favoritar Relógio Simples',
    });
    expect(heart).toHaveAttribute('aria-pressed', 'false');

    await user.click(heart);
    expect(heart).toHaveAttribute('aria-pressed', 'true');

    // Recarregar a página apaga a lista em memória; ela volta do localStorage.
    unmount();
    clearFavoritesCache();
    renderCard(watch);

    expect(
      screen.getByRole('button', { name: 'Favoritar Relógio Simples' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('unmarks the favorite on a second tap without touching the cart', async () => {
    const user = userEvent.setup();
    const { onToggleCart } = renderCard(watch);
    const heart = screen.getByRole('button', {
      name: 'Favoritar Relógio Simples',
    });

    await user.click(heart);
    await user.click(heart);

    expect(heart).toHaveAttribute('aria-pressed', 'false');
    expect(onToggleCart).not.toHaveBeenCalled();
  });
});
