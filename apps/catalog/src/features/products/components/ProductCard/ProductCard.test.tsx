import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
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

function renderCard(product: CatalogProduct) {
  render(
    <MemoryRouter>
      <ProductCard product={product} />
    </MemoryRouter>,
  );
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

  it('shows the default image for a product without photo', () => {
    renderCard({ ...watch, imageUrl: null });

    expect(
      screen.getByRole('img', { name: 'Relógio Simples (sem foto)' }),
    ).toBeInTheDocument();
  });
});
