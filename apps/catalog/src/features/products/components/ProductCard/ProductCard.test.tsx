import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CatalogProduct } from '../../types.js';
import { ProductCard } from './ProductCard.js';

const watch: CatalogProduct = {
  id: 'f3b1c2d4-0000-4000-8000-000000000065',
  name: 'Relógio Simples',
  category: 'Relógios',
  sellingPrice: 6500,
  description: 'Relógio de pulso analógico.',
  imageUrl: 'https://cdn.test/relogio.jpg',
};

describe('ProductCard', () => {
  it('shows the photo, name, category and price without any interaction', () => {
    render(<ProductCard product={watch} />);

    expect(
      screen.getByRole('img', { name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Relógios')).toBeInTheDocument();
    expect(screen.getByText(/R\$\s65,00/)).toBeInTheDocument();
  });

  it('shows the default image for a product without photo', () => {
    render(<ProductCard product={{ ...watch, imageUrl: null }} />);

    expect(
      screen.getByRole('img', { name: 'Relógio Simples (sem foto)' }),
    ).toBeInTheDocument();
  });
});
