import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { CatalogProduct } from '../../types.js';
import { ProductCard } from './ProductCard.js';

// Categoria do enum do backend (PRODUCT_CATEGORIES) e id no formato UUID.
const watch: CatalogProduct = {
  isAvailable: true,
  id: 'f3b1c2d4-0000-4000-8000-000000000065',
  code: 'Y5ZQC',
  name: 'Relógio Simples',
  category: 'Outros',
  collection: null,
  highlights: [],
  pixPrice: 6500,
  basePrice: 7150,
  description: 'Relógio de pulso analógico.',
  imageUrl: 'https://cdn.test/relogio.jpg',
  images: [],
};

// Fora de promoção, a R$ 39,90; chargerOnSale (abaixo) é como o backend o
// manda em promoção até 20/11, saindo de R$ 49,90.
const charger: CatalogProduct = {
  isAvailable: true,
  id: 'f3b1c2d4-0000-4000-8000-000000000066',
  code: 'Y5ZQC',
  name: 'Carregador Rápido',
  category: 'Eletrônicos',
  collection: null,
  highlights: [],
  pixPrice: 3990,
  basePrice: 4389,
  description: null,
  imageUrl: 'https://cdn.test/carregador.jpg',
  images: [],
};

const chargerOnSale: CatalogProduct = {
  ...charger,
  originalPrice: 5489,
  originalPixPrice: 4990,
  promotionEndsAt: '2026-11-21T02:59:59.999Z',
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

    expect(screen.queryByText(/^-\d+%$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Válido até/)).not.toBeInTheDocument();
    expect(screen.getByText(/R\$\s65,00/).closest('p')).toHaveTextContent(
      /^R\$\s65,00$/,
    );
    expect(getCartButton('Relógio Simples').className).not.toMatch(/onSale/);
  });

  it('shows a product on sale, from R$ 49,90 for R$ 39,90, valid until 20/11', () => {
    renderCard(chargerOnSale);

    expect(screen.getByText('-20%')).toBeInTheDocument();
    const originalPrice = screen.getByText(/R\$\s49,90/);
    // <s>: o preço antigo aparece riscado.
    expect(originalPrice.tagName).toBe('S');
    expect(screen.getByText(/R\$\s39,90/)).toBeInTheDocument();
    expect(screen.getByText('Válido até 20/11')).toBeInTheDocument();
    expect(getCartButton('Carregador Rápido').className).toMatch(/onSale/);
  });

  it('shows only the regular price once the backend stops sending the promotion', () => {
    renderCard({
      ...chargerOnSale,
      originalPrice: null,
      originalPixPrice: null,
      promotionEndsAt: null,
    });

    expect(screen.queryByText('-20%')).not.toBeInTheDocument();
    expect(screen.queryByText(/R\$\s49,90/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Válido até/)).not.toBeInTheDocument();
  });

  it('reads the old and the current price to screen readers', () => {
    renderCard(chargerOnSale);

    expect(screen.getByText(/R\$\s49,90/).closest('p')).toHaveTextContent(
      /^de R\$\s49,90 por R\$\s39,90$/,
    );
  });

  it('shows "Esgotado" and blocks the cart button of a sold out product', async () => {
    const user = userEvent.setup();
    const { onToggleCart } = renderCard({ ...watch, isAvailable: false });

    expect(screen.getByText('Esgotado')).toBeInTheDocument();
    const cartButton = screen.getByRole('button', {
      name: 'Relógio Simples esgotado',
    });
    expect(cartButton).toBeDisabled();
    await user.click(cartButton);
    expect(onToggleCart).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: /Adicionar/ }),
    ).not.toBeInTheDocument();
  });

  it('shows "Esgotado" instead of the sale tag for a sold out product on sale', () => {
    renderCard({ ...chargerOnSale, isAvailable: false });

    expect(screen.getByText('Esgotado')).toBeInTheDocument();
    expect(screen.queryByText('-20%')).not.toBeInTheDocument();
  });

  it('still lets the customer remove a sold out product that is already in the cart', async () => {
    const user = userEvent.setup();
    const { onToggleCart } = renderCard(
      { ...watch, isAvailable: false },
      { isInCart: true },
    );

    const removeButton = screen.getByRole('button', {
      name: 'Remover Relógio Simples do carrinho',
    });
    expect(removeButton).toBeEnabled();
    await user.click(removeButton);
    expect(onToggleCart).toHaveBeenCalledTimes(1);
  });

  it('shows no "Esgotado" for a product in stock', () => {
    renderCard(watch);

    expect(screen.queryByText('Esgotado')).not.toBeInTheDocument();
    expect(getCartButton('Relógio Simples')).toBeEnabled();
  });

  // Antes, um produto com o nome de um exemplo do Figma herdava a promoção
  // dele (#281).
  it('invents no promotion for a product with the name of a Figma example', () => {
    renderCard(charger);

    expect(screen.queryByText('Promo')).not.toBeInTheDocument();
    expect(screen.queryByText(/R\$\s49,90/)).not.toBeInTheDocument();
    expect(getCartButton('Carregador Rápido').className).not.toMatch(/onSale/);
  });
});
