import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REMOVED_PATHS, ROUTE_PATHS } from './routePaths.js';
import { routes } from './routes.js';
import { saveCartItems } from './features/cart/cartStorage.js';
import type { CatalogProduct } from './features/products/types.js';
import { getRecordedSearches, mockBackend } from './test/mockBackend.js';

// Ids no formato UUID e categorias do enum do backend (PRODUCT_CATEGORIES).
const coat: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000001',
  code: 'Y5ZQC',
  name: 'Casaco de Lã',
  category: 'Vestuário',
  collection: null,
  highlights: [],
  pixPrice: 8990,
  basePrice: 9889,
  description: null,
  imageUrl: null,
  images: [],
};

const speaker: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000002',
  code: 'Y5ZQC',
  name: 'Caixinha de Som BT',
  category: 'Eletrônicos',
  collection: null,
  highlights: [],
  pixPrice: 9990,
  basePrice: 10989,
  description: null,
  imageUrl: null,
  images: [],
};

function mockCatalog(products: CatalogProduct[]) {
  return mockBackend({ products });
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('routes', () => {
  beforeEach(() => {
    // A vitrine e a página do produto buscam o catálogo ao montar; cada
    // chamada recebe uma resposta nova (o corpo de um Response só é lido uma vez).
    mockBackend();
  });

  it('records the search typed in the header once, and not again when going back', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockCatalog([coat, speaker]);
    const router = renderAt(ROUTE_PATHS.cart);

    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
      'casaco{Enter}',
    );
    await screen.findByRole('link', { name: coat.name });
    await act(() => router.navigate(-1));
    await act(() => router.navigate(1));

    expect(router.state.location.search).toBe('?busca=casaco');
    expect(getRecordedSearches(fetchSpy)).toEqual(['casaco']);
  });

  it('searching from another page opens the showcase with the results', async () => {
    const user = userEvent.setup();
    mockCatalog([coat, speaker]);
    const router = renderAt(ROUTE_PATHS.cart);

    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
      'casaco{Enter}',
    );

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
    expect(router.state.location.search).toBe('?busca=casaco');
    // A vitrine monta do zero: o foco no título avisa que a página mudou.
    const resultsTitle = await screen.findByRole('heading', {
      name: 'Resultados da busca',
    });
    await waitFor(() => expect(resultsTitle).toHaveFocus());
    expect(screen.getByRole('link', { name: coat.name })).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: speaker.name }),
    ).not.toBeInTheDocument();
  });

  it('starts a search from another page without that page filters', async () => {
    const user = userEvent.setup();
    mockCatalog([coat, speaker]);
    const router = renderAt(`${ROUTE_PATHS.cart}?categoria=Eletr%C3%B4nicos`);

    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
      'casaco{Enter}',
    );

    expect(router.state.location.search).toBe('?busca=casaco');
  });

  it('returns to the top of the results on a category chip and on a search', async () => {
    const user = userEvent.setup();
    mockCatalog([coat, speaker]);
    renderAt(ROUTE_PATHS.home);
    await screen.findByRole('link', { name: coat.name });
    // No celular os chips ficam grudados no topo: o cliente pode tocar em um
    // deles com a vitrine rolada até o fim.
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1600);
    const scrollTo = vi.spyOn(window, 'scrollTo');

    await user.click(screen.getByRole('button', { name: 'Eletrônicos' }));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    expect(
      screen.queryByRole('link', { name: coat.name }),
    ).not.toBeInTheDocument();

    scrollTo.mockClear();
    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
      'caixinha{Enter}',
    );
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it('keeps the focus in the search field while the term is erased', async () => {
    const user = userEvent.setup();
    mockCatalog([coat, speaker]);
    renderAt('/?busca=som');
    const searchField = screen.getByRole('searchbox', {
      name: 'Buscar produto',
    });

    await user.click(searchField);
    await user.keyboard('{Backspace}{Backspace}{Backspace}');

    expect(searchField).toHaveFocus();
    await user.keyboard('casaco');
    expect(searchField).toHaveValue('casaco');
  });

  it('clears the search field when "Limpar busca" is used', async () => {
    const user = userEvent.setup();
    mockCatalog([coat, speaker]);
    renderAt('/?busca=perfume');

    await user.click(
      await screen.findByRole('button', { name: 'Limpar busca' }),
    );

    expect(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
    ).toHaveValue('');
  });

  it('renders the showcase as the home page inside the layout', async () => {
    renderAt(ROUTE_PATHS.home);

    expect(
      screen.getByRole('heading', { name: 'Catálogo de produtos' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Loja ES/ })).toBeInTheDocument();
    expect(screen.getByRole('search')).toBeInTheDocument();
    // No computador a navegação fica no header; no celular o CSS a leva para
    // a barra de abas no rodapé.
    expect(
      within(screen.getByRole('banner')).getByRole('navigation', {
        name: 'Navegação principal',
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Ainda não há produtos no catálogo'),
    ).toBeInTheDocument();
  });

  it.each([
    [ROUTE_PATHS.categories, 'Categorias'],
    [ROUTE_PATHS.cart, 'Carrinho'],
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
      isAvailable: true,
      id: '00000000-0000-4000-8000-000000000001',
      code: 'Y5ZQC',
      name: 'Casaco de Lã',
      category: 'Vestuário',
      collection: null,
      highlights: [],
      pixPrice: 8990,
      basePrice: 9889,
      description: null,
      imageUrl: null,
      images: [],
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
    const header = screen.getByRole('banner');
    expect(
      await within(header).findByText('Detalhes Do Produto'),
    ).toBeInTheDocument();
    expect(
      within(header).getByRole('link', { name: 'Vitrine' }),
    ).toBeInTheDocument();
    expect(
      within(header).getByRole('button', { name: 'Compartilhar produto' }),
    ).toBeInTheDocument();
  });

  it('offers to share a loaded product, as in the Figma', async () => {
    mockCatalog([coat]);

    renderAt(`/produtos/${coat.id}`);

    expect(
      await screen.findByRole('heading', { level: 1, name: coat.name }),
    ).toBeInTheDocument();
    // Um na barra do celular e outro na linha de cima do computador (CSS).
    expect(
      screen.getAllByRole('button', { name: 'Compartilhar produto' }),
    ).toHaveLength(2);
  });

  it('counts different products in the navigation, not the quantities', async () => {
    saveCartItems([
      { productId: coat.id, quantity: 2 },
      { productId: speaker.id, quantity: 1 },
    ]);
    mockCatalog([coat, speaker]);

    renderAt(ROUTE_PATHS.home);

    expect(
      screen.getByRole('link', { name: 'Carrinho, 2 itens' }),
    ).toBeInTheDocument();
  });

  it('counts the products added to the cart in the navigation', async () => {
    const user = userEvent.setup();
    mockCatalog([coat, speaker]);
    renderAt(ROUTE_PATHS.home);

    expect(screen.getByRole('link', { name: 'Carrinho' })).toBeInTheDocument();

    await user.click(
      await screen.findByRole('button', {
        name: `Adicionar ${coat.name} ao carrinho`,
      }),
    );
    expect(
      screen.getByRole('link', { name: 'Carrinho, 1 item' }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: `Adicionar ${speaker.name} ao carrinho`,
      }),
    );
    expect(
      screen.getByRole('link', { name: 'Carrinho, 2 itens' }),
    ).toBeInTheDocument();
  });

  it('shares the product page from the mobile bar, without the query', async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      value: share,
      configurable: true,
    });
    mockCatalog([coat]);
    renderAt(`/produtos/${coat.id}?origem=whatsapp`);
    await screen.findByRole('heading', { level: 1, name: coat.name });

    await user.click(
      within(screen.getByRole('banner')).getByRole('button', {
        name: 'Compartilhar produto',
      }),
    );

    expect(share).toHaveBeenCalledWith({
      title: `${coat.name} | Loja ES`,
      url: `${window.location.origin}/produtos/${coat.id}`,
    });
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

  it.each(REMOVED_PATHS)(
    'sends an old link to %s to the showcase',
    async (path) => {
      const router = renderAt(path);

      expect(
        await screen.findByRole('heading', { name: 'Catálogo de produtos' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
      // Troca a entrada do histórico: o "voltar" não reabre o link antigo.
      expect(router.state.historyAction).toBe('REPLACE');
    },
  );

  it.each([ROUTE_PATHS.home, ROUTE_PATHS.categories, ROUTE_PATHS.cart])(
    'opens a finished page from the %s tab, never "Em construção"',
    (path) => {
      renderAt(path);

      expect(screen.queryByText(/em construção/i)).not.toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Página não encontrada' }),
      ).not.toBeInTheDocument();
    },
  );

  it('renders the not found page for unknown paths', () => {
    renderAt('/rota-que-nao-existe');

    expect(
      screen.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeInTheDocument();
  });
});
