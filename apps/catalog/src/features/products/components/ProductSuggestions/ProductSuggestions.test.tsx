import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { mockProductExtras } from '../../../../test/mockProductExtras.js';
import type { CatalogProduct } from '../../types.js';
import { ProductSuggestions } from './ProductSuggestions.js';

vi.mock('../../placeholders/productExtras.js', { spy: true });

const watch: CatalogProduct = {
  isAvailable: true,
  id: 'f3b1c2d4-0000-4000-8000-000000000065',
  code: 'Y5ZQC',
  name: 'Relógio Esportivo Classic',
  category: 'Outros',
  collection: null,
  highlights: [],
  pixPrice: 14990,
  basePrice: 16489,
  description: null,
  imageUrl: 'https://cdn.test/relogio.jpg',
  images: [],
};

function renderSuggestions(initialPath: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <ProductSuggestions products={[watch]} /> },
      {
        path: '/produtos/:productId',
        element: <ProductSuggestions products={[watch]} />,
      },
    ],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('ProductSuggestions', () => {
  it('shows a compact card with photo, category, name and price, without cart', () => {
    renderSuggestions('/');

    expect(
      screen.getByRole('img', { name: 'Relógio Esportivo Classic' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Outros')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Relógio Esportivo Classic' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/R\$\s149,90/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('opens the product keeping the way back to the showcase filters', async () => {
    const user = userEvent.setup();
    const router = renderSuggestions('/?busca=xyz');

    await user.click(
      screen.getByRole('link', { name: 'Relógio Esportivo Classic' }),
    );

    expect(router.state.location.pathname).toBe(`/produtos/${watch.id}`);
    expect(router.state.location.state).toEqual({
      showcaseSearch: '?busca=xyz',
    });
  });

  it('opens the product without the showcase state when used on another product page', async () => {
    const user = userEvent.setup();
    const router = renderSuggestions('/produtos/outro-produto');

    await user.click(
      screen.getByRole('link', { name: 'Relógio Esportivo Classic' }),
    );

    expect(router.state.location.pathname).toBe(`/produtos/${watch.id}`);
    expect(router.state.location.state).toBeNull();
  });

  it('shows the stock tag instead of the category when asked', () => {
    const sweater: CatalogProduct = {
      ...watch,
      id: 'f3b1c2d4-0000-4000-8000-000000000066',
      code: 'Y5ZQC',
      name: 'Suéter Tricô Grafite',
    };
    // Simula o estoque que o backend ainda não manda: as últimas 2 unidades.
    mockProductExtras({
      [sweater.id]: { stockStatus: 'low_stock', stockQuantity: 2 },
    });
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <ProductSuggestions products={[watch, sweater]} showStock />,
        },
      ],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);

    const [watchCard, sweaterCard] = screen.getAllByRole('article');
    expect(watchCard).toHaveTextContent('Em estoque');
    expect(sweaterCard).toHaveTextContent('Últimas 2 un.');
    expect(screen.queryByText('Outros')).not.toBeInTheDocument();
  });
});
