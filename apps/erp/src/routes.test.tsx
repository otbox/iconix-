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
      screen.getByRole('heading', { name: 'Painel administrativo' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Navegação principal' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Backend conectado/)).toBeInTheDocument();
  });

  it.each([
    [ROUTE_PATHS.products, 'Produtos'],
    [ROUTE_PATHS.productRegistration, 'Cadastrar produto'],
  ])('renders the page at %s', (path, heading) => {
    renderAt(path);

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('marks only the current page as active in the navigation', () => {
    renderAt(ROUTE_PATHS.productRegistration);

    expect(
      screen.getByRole('link', { name: 'Cadastrar produto' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Produtos' })).not.toHaveAttribute(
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
