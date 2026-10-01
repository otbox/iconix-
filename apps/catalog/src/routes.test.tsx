import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_PATHS } from './routePaths.js';
import { routes } from './routes.js';
import type { CatalogProduct } from './features/products/types.js';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('routes', () => {
  beforeEach(() => {
    // A vitrine e a página do produto buscam o catálogo ao montar; cada
    // chamada recebe uma resposta nova (o corpo de um Response só é lido uma vez).
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(new Response('[]')),
    );
  });

  it('searching from another page opens the showcase with the results', async () => {
    const user = userEvent.setup();
    const router = renderAt(ROUTE_PATHS.cart);

    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
      'casaco{Enter}',
    );

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
    expect(router.state.location.search).toBe('?busca=casaco');
    expect(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
    ).toHaveValue('casaco');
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

  it('"← Vitrine" on the product page returns to the same filtered showcase', async () => {
    const user = userEvent.setup();
    const coat: CatalogProduct = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Casaco de Lã',
      category: 'Vestuário',
      sellingPrice: 8990,
      description: null,
      imageUrl: null,
    };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify([coat]))),
    );
    const router = renderAt('/?categoria=Vestu%C3%A1rio');
    // A vitrine estava rolada quando o cliente abriu o produto.
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(800);
    const scrollTo = vi.spyOn(window, 'scrollTo');

    await user.click(await screen.findByRole('link', { name: coat.name }));
    const [backLink] = await screen.findAllByRole('link', { name: 'Vitrine' });
    await user.click(backLink);

    // Volta pelo histórico: mesma vitrine, mesma rolagem e sem entrada nova.
    await waitFor(() => expect(router.state.historyAction).toBe('POP'));
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
    expect(router.state.location.search).toBe('?categoria=Vestu%C3%A1rio');
    expect(scrollTo).toHaveBeenLastCalledWith(0, 800);
  });

  it('shows the details bar of the Figma on the product page', async () => {
    renderAt('/produtos/00000000-0000-4000-8000-000000000001');

    // No celular ela substitui o header da vitrine (a troca é feita por CSS).
    expect(await screen.findByText('Detalhes do produto')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Vitrine' })).not.toHaveLength(
      0,
    );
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
