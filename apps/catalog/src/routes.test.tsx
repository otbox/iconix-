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
    // A página inicial busca os produtos do catálogo ao montar.
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]'));
  });

  it('renders the showcase as the home page inside the layout', async () => {
    renderAt(ROUTE_PATHS.home);

    expect(
      screen.getByRole('heading', { name: 'Catálogo de produtos' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Loja ES/ })).toBeInTheDocument();
    expect(screen.getByRole('search')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Navegação principal' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Ainda não há produtos no catálogo'),
    ).toBeInTheDocument();
  });

  it.each([
    [ROUTE_PATHS.categories, 'Categorias'],
    [ROUTE_PATHS.cart, 'Carrinho'],
    [ROUTE_PATHS.profile, 'Perfil'],
  ])('renders the page at %s', (path, heading) => {
    renderAt(path);

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('renders the product details page for /produtos/:productId', async () => {
    renderAt('/produtos/42');

    // O catálogo simulado está vazio, então o produto 42 não existe.
    expect(
      await screen.findByRole('heading', { name: 'Produto não encontrado' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voltar para a vitrine' }),
    ).toHaveAttribute('href', ROUTE_PATHS.home);
  });

  it('marks only the current page as active in the navigation', () => {
    renderAt(ROUTE_PATHS.cart);

    expect(screen.getByRole('link', { name: 'Carrinho' })).toHaveAttribute(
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
