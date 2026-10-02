import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { CatalogProduct } from '../../features/products/types.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import { ProductDetailsPage } from './ProductDetailsPage.js';

// Ids no formato UUID e categorias do enum do backend (PRODUCT_CATEGORIES).
const watch: CatalogProduct = {
  id: '6d9b1c2e-3f4a-4b5c-8d6e-7f8091a2b3c4',
  name: 'Relógio Simples',
  category: 'Outros',
  sellingPrice: 6500,
  description: 'Relógio de pulso analógico, resistente e confortável.',
  imageUrl: 'https://cdn.test/relogio.jpg',
};

const ring: CatalogProduct = {
  id: '0e1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b',
  name: 'Anel Dourado',
  category: 'Outros',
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

    renderDetailsPage(watch.id);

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

  it('keeps the focus on the page when "Tentar novamente" is used', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify([watch])));
    renderDetailsPage(watch.id);

    await user.click(
      await screen.findByRole('button', { name: 'Tentar novamente' }),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: watch.name }),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveFocus();
  });

  it('shares the product link with the same title as the tab', async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      value: share,
      configurable: true,
    });
    mockCatalogResponse([watch, ring]);
    renderDetailsPage(watch.id);

    await user.click(
      await screen.findByRole('button', { name: 'Compartilhar produto' }),
    );

    expect(share).toHaveBeenCalledWith({
      title: 'Relógio Simples | Loja ES',
      url: `${window.location.origin}/produtos/${watch.id}`,
    });
  });

  it('hides the description section when the product has no description', async () => {
    mockCatalogResponse([watch, ring]);

    renderDetailsPage(ring.id);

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
    const router = renderDetailsPage('9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d');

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

    renderDetailsPage(watch.id);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o produto',
    );

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Relógio Simples' }),
    ).toBeInTheDocument();
  });
});
