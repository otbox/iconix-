import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_PATHS } from './routePaths.js';
import { routes } from './routes.js';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

describe('routes', () => {
  beforeEach(() => {
    // A página inicial faz a chamada de teste ao backend ao montar.
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Hello World!'),
    );
  });

  it('renders the home page inside the layout', async () => {
    renderAt(ROUTE_PATHS.home);

    expect(
      screen.getByRole('heading', { name: 'Catálogo de produtos' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Navegação principal' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Backend conectado/)).toBeInTheDocument();
  });

  it('renders the products page', () => {
    renderAt(ROUTE_PATHS.products);

    expect(
      screen.getByRole('heading', { name: 'Produtos' }),
    ).toBeInTheDocument();
  });

  it('renders the details page with the product id from the URL', () => {
    renderAt('/produtos/42');

    expect(
      screen.getByRole('heading', { name: 'Produto 42' }),
    ).toBeInTheDocument();
  });

  it('keeps "Produtos" active in the navigation on the details page', () => {
    renderAt('/produtos/42');

    expect(screen.getByRole('link', { name: 'Produtos' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Início' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('renders the not found page for unknown paths', () => {
    renderAt('/rota-que-nao-existe');

    expect(
      screen.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeInTheDocument();
  });
});
