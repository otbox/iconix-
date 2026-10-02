import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductImage } from './ProductImage.js';

describe('ProductImage', () => {
  it('renders the product photo', () => {
    render(<ProductImage src="https://cdn.test/relogio.jpg" alt="Relógio" />);

    expect(screen.getByRole('img', { name: 'Relógio' })).toHaveAttribute(
      'src',
      'https://cdn.test/relogio.jpg',
    );
  });

  it('renders the default image when the product has no photo', () => {
    render(<ProductImage src={null} alt="Relógio" />);

    expect(
      screen.getByRole('img', { name: 'Relógio (sem foto)' }),
    ).toBeInTheDocument();
  });

  it('falls back to the default image when the photo fails to load', () => {
    render(<ProductImage src="https://cdn.test/quebrada.jpg" alt="Relógio" />);

    fireEvent.error(screen.getByRole('img', { name: 'Relógio' }));

    expect(
      screen.getByRole('img', { name: 'Relógio (sem foto)' }),
    ).toBeInTheDocument();
  });

  it('tries again when the photo URL changes after a failure', () => {
    const { rerender } = render(
      <ProductImage src="https://cdn.test/quebrada.jpg" alt="Relógio" />,
    );
    fireEvent.error(screen.getByRole('img', { name: 'Relógio' }));

    rerender(<ProductImage src="https://cdn.test/nova.jpg" alt="Relógio" />);

    expect(screen.getByRole('img', { name: 'Relógio' })).toHaveAttribute(
      'src',
      'https://cdn.test/nova.jpg',
    );
  });
});
