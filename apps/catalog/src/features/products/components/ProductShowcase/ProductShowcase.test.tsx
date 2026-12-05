import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../../cart/CartProvider.js';
import { loadCartItems, saveCartItems } from '../../../cart/cartStorage.js';
import { getRequestedUrls, mockBackend } from '../../../../test/mockBackend.js';
import type { CatalogProduct } from '../../types.js';
import { ProductShowcase } from './ProductShowcase.js';

// Ids no formato UUID e categorias do enum do backend (PRODUCT_CATEGORIES).
function createProduct(
  index: number,
  name: string,
  category: string,
): CatalogProduct {
  const id = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
  return {
    isAvailable: true,
    id,
    code: 'Y5ZQC',
    name,
    category,
    collection: null,
    highlights: [],
    pixPrice: 9990,
    basePrice: 10989,
    description: null,
    imageUrl: `https://cdn.test/${id}.jpg`,
    images: [],
  };
}

const catalogProducts = [
  createProduct(1, 'Casaco de Lã', 'Vestuário'),
  createProduct(2, 'Mouse Simples com Fio', 'Eletrônicos'),
  createProduct(3, 'Caixinha de Som BT', 'Eletrônicos'),
  createProduct(4, 'Anel Dourado', 'Outros'),
];

function mockCatalogResponse(products: CatalogProduct[]) {
  return mockBackend({ products });
}

function renderShowcase(initialPath = '/') {
  const router = createMemoryRouter(
    [{ path: '/', element: <ProductShowcase /> }],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />, { wrapper: CartProvider });
  return router;
}

// A vitrine tem duas regiões "status": o resumo da contagem e o aviso do
// carrinho. O resumo é encontrado pelo texto da contagem.
function getResultsSummary(): HTMLElement {
  const summary = screen.getByText(
    /^\d+ (item|itens|produto encontrado|produtos encontrados)$/,
  );
  // Precisa continuar sendo região "status" para o leitor de tela anunciar.
  expect(summary).toHaveAttribute('role', 'status');
  return summary;
}

function getProductNames(): string[] {
  return screen
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent ?? '');
}

describe('ProductShowcase', () => {
  it('shows every product with photo, name and price once loaded', async () => {
    mockCatalogResponse(catalogProducts);

    renderShowcase();

    expect(screen.getByText('Carregando produtos…')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Todos os produtos' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toHaveLength(4);
    expect(screen.getByText('4 itens')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Casaco de Lã' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s99,90/)).toHaveLength(4);
  });

  it('shows the store banner, "Todos os produtos" and the warranty card without filters', async () => {
    mockCatalogResponse(catalogProducts);

    renderShowcase();

    // A faixa vem dos dados da loja, que não esperam os produtos.
    const banner = await screen.findByText(/^Loja Aberta/);
    expect(banner).toHaveTextContent('Loja Aberta');
    expect(screen.queryByText(/Entrega expressa/)).not.toBeInTheDocument();
    expect(screen.getByText('Hoje até 18h')).toBeInTheDocument();

    const title = await screen.findByRole('heading', {
      level: 2,
      name: 'Todos os produtos',
    });
    expect(getResultsSummary()).toHaveTextContent('4 itens');
    expect(
      banner.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // No fim da vitrine, depois do último card da grade.
    const warranty = screen.getByRole('complementary', {
      name: 'Garantia Loja ES',
    });
    expect(warranty).toHaveTextContent(
      'Garantia de até 30 dias apenas para defeitos de fábrica.',
    );
    const lastCard = screen.getAllByRole('article').at(-1);
    expect(
      lastCard!.compareDocumentPosition(warranty) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it.each([
    ['a category', '/?categoria=Eletr%C3%B4nicos'],
    ['a search', '/?busca=som'],
  ])(
    'hides the store banner, "Todos os produtos" and the warranty card with %s',
    async (_, path) => {
      mockCatalogResponse(catalogProducts);

      renderShowcase(path);

      expect(
        await screen.findByRole('heading', { name: 'Caixinha de Som BT' }),
      ).toBeInTheDocument();
      expect(screen.queryByText(/Loja Aberta/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Hoje até/)).not.toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Todos os produtos' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('complementary', { name: 'Garantia Loja ES' }),
      ).not.toBeInTheDocument();
    },
  );

  it('shows one chip per category plus "Todos"', async () => {
    mockCatalogResponse(catalogProducts);

    renderShowcase();

    const filter = await screen.findByRole('group', {
      name: 'Filtrar por categoria',
    });
    expect(
      within(filter)
        .getAllByRole('button')
        .map((chip) => chip.textContent),
    ).toEqual(['Todos', 'Eletrônicos', 'Outros', 'Vestuário']);
    expect(
      within(filter).getByRole('button', { name: 'Todos' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  describe('order of the category chips', () => {
    function getChipNames(filter: HTMLElement): string[] {
      return within(filter)
        .getAllByRole('button')
        .map((chip) => chip.textContent ?? '');
    }

    async function findFilter(): Promise<HTMLElement> {
      return screen.findByRole('group', { name: 'Filtrar por categoria' });
    }

    it('follows the order of the categories API, skipping categories without products', async () => {
      // "Bebidas" está cadastrada, mas nenhum produto do catálogo a usa.
      mockBackend({
        products: catalogProducts,
        categories: ['Vestuário', 'Bebidas', 'Outros', 'Eletrônicos'],
      });
      renderShowcase();

      const filter = await findFilter();

      await waitFor(() =>
        expect(getChipNames(filter)).toEqual([
          'Todos',
          'Vestuário',
          'Outros',
          'Eletrônicos',
        ]),
      );
    });

    it('puts the categories missing from the API at the end, alphabetically', async () => {
      mockBackend({
        products: [
          ...catalogProducts,
          createProduct(5, 'Batom', 'Higiene e Beleza'),
        ],
        categories: ['Vestuário', 'Eletrônicos'],
      });
      renderShowcase();

      const filter = await findFilter();

      await waitFor(() =>
        expect(getChipNames(filter)).toEqual([
          'Todos',
          'Vestuário',
          'Eletrônicos',
          'Higiene e Beleza',
          'Outros',
        ]),
      );
    });

    it('shows the chips alphabetically, with the products, when the categories cannot be read', async () => {
      const fetchSpy = mockBackend({
        products: catalogProducts,
        categories: new TypeError('Failed to fetch'),
      });
      renderShowcase();

      const filter = await findFilter();
      await waitFor(() =>
        expect(getRequestedUrls(fetchSpy)).toContain(
          '/backend/api/v1/categories',
        ),
      );

      expect(getChipNames(filter)).toEqual([
        'Todos',
        'Eletrônicos',
        'Outros',
        'Vestuário',
      ]);
      expect(getProductNames()).toHaveLength(4);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('shows only the products of the chosen category and how many were found', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    const router = renderShowcase();

    await user.click(
      await screen.findByRole('button', { name: 'Eletrônicos' }),
    );

    expect(getProductNames()).toEqual([
      'Mouse Simples com Fio',
      'Caixinha de Som BT',
    ]);
    expect(getResultsSummary()).toHaveTextContent(
      '2 produtos encontrados em Eletrônicos',
    );
    expect(screen.getByRole('button', { name: 'Eletrônicos' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(router.state.location.search).toBe('?categoria=Eletr%C3%B4nicos');
  });

  it('goes back to every product when "Todos" or the active filter badge is used', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    renderShowcase('/?categoria=Vestu%C3%A1rio');

    expect(
      await screen.findByRole('heading', { name: 'Vestuário' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toEqual(['Casaco de Lã']);

    await user.click(
      screen.getByRole('button', { name: 'Remover filtro Vestuário' }),
    );
    expect(getProductNames()).toHaveLength(4);
    // O selo sumiu com o filtro: o foco vai para o título da seção.
    expect(
      screen.getByRole('heading', { name: 'Todos os produtos' }),
    ).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Vestuário' }));
    await user.click(screen.getByRole('button', { name: 'Todos' }));
    expect(getProductNames()).toHaveLength(4);
  });

  it('shows the empty state when the category has no products', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    const router = renderShowcase('/?categoria=Perfumes');

    expect(
      await screen.findByText('Nenhum produto disponível'),
    ).toBeInTheDocument();
    // Sem busca, não há o que limpar: só "Ver todas as categorias".
    expect(
      screen.queryByRole('button', { name: 'Limpar busca' }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Ver todas as categorias' }),
    );

    expect(router.state.location.search).toBe('');
    expect(getProductNames()).toHaveLength(4);
    // O botão sumiu com o painel: o foco vai para os chips, para o cliente
    // escolher outra categoria.
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveFocus();
  });

  it('shows only the products whose name matches the search, ignoring accents', async () => {
    mockCatalogResponse(catalogProducts);

    renderShowcase('/?busca=la');

    expect(
      await screen.findByRole('heading', { name: 'Resultados da busca' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toEqual(['Casaco de Lã']);
    expect(getResultsSummary()).toHaveTextContent(
      '1 produto encontrado para "la"',
    );
  });

  it('combines the search with the selected category', async () => {
    mockCatalogResponse(catalogProducts);

    renderShowcase('/?categoria=Eletr%C3%B4nicos&busca=som');

    expect(
      await screen.findByRole('heading', { name: 'Eletrônicos' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toEqual(['Caixinha de Som BT']);
    expect(getResultsSummary()).toHaveTextContent(
      '1 produto encontrado para "som" em Eletrônicos',
    );
  });

  it('keeps the search when the customer changes the category', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    const router = renderShowcase('/?busca=o');

    await user.click(await screen.findByRole('button', { name: 'Outros' }));

    expect(getProductNames()).toEqual(['Anel Dourado']);
    expect(router.state.location.search).toBe('?busca=o&categoria=Outros');
  });

  it('ignores a search made only of spaces in the URL', async () => {
    mockCatalogResponse(catalogProducts);

    renderShowcase('/?busca=%20%20');

    expect(
      await screen.findByRole('heading', { name: 'Todos os produtos' }),
    ).toBeInTheDocument();
    expect(getResultsSummary()).toHaveTextContent('4 itens');
    expect(
      screen.queryByRole('button', { name: /Remover busca/ }),
    ).not.toBeInTheDocument();
  });

  it('does not add a history entry when the active filter is chosen again', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    const router = renderShowcase();
    const initialKey = router.state.location.key;

    await user.click(await screen.findByRole('button', { name: 'Todos' }));

    expect(router.state.location.key).toBe(initialKey);
  });

  it('shows the "em" connector before the category badge, as in the Figma', async () => {
    mockCatalogResponse(catalogProducts);

    renderShowcase('/?categoria=Eletr%C3%B4nicos');

    const badge = await screen.findByRole('button', {
      name: 'Remover filtro Eletrônicos',
    });
    expect(badge.previousElementSibling).toHaveTextContent('em');
  });

  describe('with a filter (Figma "Eletrônicos Filtrados")', () => {
    // 3 eletrônicos, como no Figma: a 4ª célula da grade sobraria vazia.
    const productsWithThreeElectronics = [
      ...catalogProducts,
      createProduct(5, 'Pilha AA Alcalina (4un)', 'Eletrônicos'),
    ];

    it('shows "3 produtos encontrados em Eletrônicos ×" without a visible title and "Procurando mais?" in the 4th place', async () => {
      mockCatalogResponse(productsWithThreeElectronics);

      renderShowcase('/?categoria=Eletr%C3%B4nicos');

      const badge = await screen.findByRole('button', {
        name: 'Remover filtro Eletrônicos',
      });
      expect(badge).toHaveTextContent('Eletrônicos');
      expect(getResultsSummary()).toHaveTextContent(
        '3 produtos encontrados em Eletrônicos',
      );
      // O título continua para o leitor de tela, mas não aparece.
      expect(
        screen.getByRole('heading', { level: 2, name: 'Eletrônicos' }),
      ).toHaveClass('visually-hidden');

      const cells = screen.getAllByRole('listitem');
      expect(cells).toHaveLength(4);
      expect(cells[3]).toHaveTextContent('Procurando mais?');
      // O aviso vem de GET /api/v1/store.
      expect(
        await within(cells[3]).findByText(
          'Chegam novidades todas as sextas na loja!',
        ),
      ).toBeInTheDocument();
    });

    it('does not show "Procurando mais?" when the products fill the grid', async () => {
      mockCatalogResponse(catalogProducts);

      renderShowcase('/?categoria=Eletr%C3%B4nicos');

      expect(await screen.findAllByRole('listitem')).toHaveLength(2);
      expect(screen.queryByText('Procurando mais?')).not.toBeInTheDocument();
    });

    it('goes back to the showcase without filters with "Ver todas"', async () => {
      const user = userEvent.setup();
      mockCatalogResponse(productsWithThreeElectronics);
      const router = renderShowcase('/?categoria=Eletr%C3%B4nicos&busca=i');

      await user.click(
        await screen.findByRole('button', { name: 'Ver todas' }),
      );

      expect(router.state.location.search).toBe('');
      expect(getProductNames()).toHaveLength(5);
      expect(
        screen.getByRole('heading', { name: 'Todos os produtos' }),
      ).toHaveFocus();
    });

    it('keeps announcing how many products were found when the filter or the search changes', async () => {
      const user = userEvent.setup();
      mockCatalogResponse(productsWithThreeElectronics);
      const router = renderShowcase('/?categoria=Eletr%C3%B4nicos');

      await screen.findByRole('button', { name: 'Remover filtro Eletrônicos' });
      // A mesma região "status" do começo ao fim: uma região criada junto
      // com o texto novo não seria anunciada.
      const summary = getResultsSummary();

      await user.click(screen.getByRole('button', { name: 'Vestuário' }));
      expect(summary).toHaveTextContent('1 produto encontrado em Vestuário');

      await act(() => router.navigate('/?busca=perfume'));
      expect(summary).toHaveTextContent(
        '0 produtos encontrados para "perfume"',
      );
      expect(summary).toBeInTheDocument();
    });
  });

  it('shows the empty panel, both buttons and the most searched products when the search finds nothing', async () => {
    const watch = createProduct(5, 'Relógio Simples', 'Outros');
    // O ranking vem da API, numa ordem diferente da do catálogo.
    const fetchSpy = mockBackend({
      products: [...catalogProducts, watch],
      mostSearched: [watch, catalogProducts[2], catalogProducts[0]],
    });
    renderShowcase('/?busca=perfume');

    const title = await screen.findByText('Nenhum produto disponível');
    expect(
      screen.getByText('Verifique outra categoria ou pesquise novamente.'),
    ).toBeInTheDocument();
    expect(title.closest('.full-bleed')).not.toBeNull();
    expect(
      screen.getByRole('button', { name: 'Limpar busca' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Ver todas as categorias' }),
    ).toBeInTheDocument();

    // Nada visível acima do painel: o título e a contagem ficam só para o
    // leitor de tela, e os selos de filtro somem.
    expect(getResultsSummary()).toHaveTextContent(
      '0 produtos encontrados para "perfume"',
    );
    expect(getResultsSummary().closest('.visually-hidden')).not.toBeNull();
    expect(
      screen.queryByRole('button', { name: /Remover busca/ }),
    ).not.toBeInTheDocument();

    // Os produtos do ranking, na ordem da API.
    const mostSearched = await screen.findByRole('region', {
      name: 'Mais buscados na semana',
    });
    expect(within(mostSearched).getByText('Sugestões rápidas')).toBeVisible();
    expect(
      within(mostSearched)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Relógio Simples', 'Caixinha de Som BT', 'Casaco de Lã']);
    expect(
      within(mostSearched).getByRole('link', { name: 'Casaco de Lã' }),
    ).toHaveAttribute('href', `/produtos/${catalogProducts[0].id}`);
    expect(getRequestedUrls(fetchSpy)).toContain(
      '/backend/api/v1/catalog/products/most-searched?limit=4',
    );
  });

  it.each([
    ['fails', new TypeError('Failed to fetch')],
    ['is empty', []],
  ])(
    'hides the most searched section when the ranking %s',
    async (_, mostSearched) => {
      const fetchSpy = mockBackend({ products: catalogProducts, mostSearched });
      renderShowcase('/?busca=perfume');

      expect(
        await screen.findByText('Nenhum produto disponível'),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(getRequestedUrls(fetchSpy)).toContain(
          '/backend/api/v1/catalog/products/most-searched?limit=4',
        ),
      );
      expect(
        screen.queryByRole('region', { name: 'Mais buscados na semana' }),
      ).not.toBeInTheDocument();
    },
  );

  it('hides the most searched section while the ranking loads', async () => {
    mockBackend({ products: catalogProducts });
    vi.mocked(globalThis.fetch).mockImplementation((input) =>
      String(input).includes('most-searched')
        ? new Promise(() => {})
        : Promise.resolve(new Response(JSON.stringify(catalogProducts))),
    );
    renderShowcase('/?busca=perfume');

    expect(
      await screen.findByText('Nenhum produto disponível'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Mais buscados na semana' }),
    ).not.toBeInTheDocument();
  });

  it('clears only the search with "Limpar busca"', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    const router = renderShowcase('/?categoria=Eletr%C3%B4nicos&busca=perfume');

    expect(
      await screen.findByText('Nenhum produto disponível'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpar busca' }));

    expect(router.state.location.search).toBe('?categoria=Eletr%C3%B4nicos');
    expect(getProductNames()).toEqual([
      'Mouse Simples com Fio',
      'Caixinha de Som BT',
    ]);
    expect(
      screen.queryByRole('region', { name: 'Mais buscados na semana' }),
    ).not.toBeInTheDocument();
  });

  it('removes the search with its badge, keeping the category', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    renderShowcase('/?categoria=Eletr%C3%B4nicos&busca=som');

    await user.click(
      await screen.findByRole('button', { name: 'Remover busca "som"' }),
    );

    expect(getProductNames()).toEqual([
      'Mouse Simples com Fio',
      'Caixinha de Som BT',
    ]);
  });

  it('adds a product to the cart from its card and stays on the showcase', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    const router = renderShowcase();

    await user.click(
      await screen.findByRole('button', {
        name: 'Adicionar Caixinha de Som BT ao carrinho',
      }),
    );

    expect(router.state.location.pathname).toBe('/');
    expect(
      screen.getByRole('button', {
        name: 'Remover Caixinha de Som BT do carrinho',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Caixinha de Som BT adicionado ao carrinho'),
    ).toHaveAttribute('role', 'status');
    expect(loadCartItems()).toEqual([
      { productId: catalogProducts[2].id, quantity: 1 },
    ]);
  });

  it('removes the product when its cart button is used again', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(catalogProducts);
    renderShowcase();

    await user.click(
      await screen.findByRole('button', {
        name: 'Adicionar Anel Dourado ao carrinho',
      }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Remover Anel Dourado do carrinho' }),
    );

    expect(
      screen.getByRole('button', {
        name: 'Adicionar Anel Dourado ao carrinho',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Anel Dourado removido do carrinho'),
    ).toHaveAttribute('role', 'status');
  });

  it('shows the products already in the saved cart as added', async () => {
    saveCartItems([{ productId: catalogProducts[0].id, quantity: 1 }]);
    mockCatalogResponse(catalogProducts);
    renderShowcase();

    expect(
      await screen.findByRole('button', {
        name: 'Remover Casaco de Lã do carrinho',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /^Adicionar .* ao carrinho$/ }),
    ).toHaveLength(3);
  });

  it('tells the customer when the catalog has no products yet', async () => {
    mockCatalogResponse([]);

    renderShowcase();

    expect(
      await screen.findByText('Ainda não há produtos no catálogo'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Filtrar por categoria' }),
    ).not.toBeInTheDocument();
  });

  it('shows an error with a retry button when the backend cannot be reached', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // A primeira leitura dos produtos falha; a do "Tentar novamente" responde.
    mockBackend({ products: catalogProducts, productFailures: 1 });

    renderShowcase();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível carregar os produtos');
    // Mesmo painel de ponta a ponta da busca sem resultado.
    expect(alert).toHaveClass('full-bleed');

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', { name: 'Todos os produtos' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toHaveLength(4);
    // O botão sumiu com a mensagem de erro, mas o foco não caiu no começo da
    // página.
    expect(document.body).not.toHaveFocus();
  });
});
