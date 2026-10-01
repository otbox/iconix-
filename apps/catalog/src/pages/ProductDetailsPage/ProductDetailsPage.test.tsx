import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { CatalogProduct } from '../../features/products/types.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import { ProductDetailsPage } from './ProductDetailsPage.js';

const watch: CatalogProduct = {
  id: 'relogio-simples',
  name: 'Relógio Simples',
  category: 'Relógios',
  sellingPrice: 6500,
  description: 'Relógio de pulso analógico, resistente e confortável.',
  imageUrl: 'https://cdn.test/relogio.jpg',
};

const ring: CatalogProduct = {
  id: 'anel-dourado',
  name: 'Anel Dourado',
  category: 'Bijuterias',
  sellingPrice: 2990,
  description: null,
  imageUrl: null,
};

function mockCatalogResponse(products: CatalogProduct[]) {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    new Response(JSON.stringify(products)),
  );
}

function renderDetailsPage(productId: string) {
  const router = createMemoryRouter(
    [
      { path: ROUTE_PATHS.productDetails, element: <ProductDetailsPage /> },
      { path: ROUTE_PATHS.home, element: <p>Vitrine</p> },
    ],
    { initialEntries: [`/produtos/${productId}`] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('ProductDetailsPage', () => {
  it('shows the photo, name, price and description of the product', async () => {
    mockCatalogResponse([watch, ring]);

    renderDetailsPage('relogio-simples');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/R\$\s65,00/)).toBeInTheDocument();
    expect(
      screen.getByText('Relógio de pulso analógico, resistente e confortável.'),
    ).toBeInTheDocument();
    expect(document.title).toBe('Relógio Simples | Loja ES');
  });

  it('hides the description section when the product has no description', async () => {
    mockCatalogResponse([watch, ring]);

    renderDetailsPage('anel-dourado');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Anel Dourado' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Descrição' }),
    ).not.toBeInTheDocument();
  });

  it('shows "Produto não encontrado" with a way back for an unknown product', async () => {
    const user = userEvent.setup();
    mockCatalogResponse([watch]);
    const router = renderDetailsPage('nao-existe');

    expect(
      await screen.findByRole('heading', { name: 'Produto não encontrado' }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('link', { name: 'Voltar para a vitrine' }),
    );

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
  });

  it('shows an error with a retry button when the backend cannot be reached', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify([watch])));

    renderDetailsPage('relogio-simples');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o produto',
    );

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Relógio Simples' }),
    ).toBeInTheDocument();
  });
});
