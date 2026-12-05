import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CAROUSEL_PRODUCT_LIMIT } from '../../features/products/components/CategoryCarousel/CategoryCarousel.js';
import { clearCatalogProductsCache } from '../../features/products/hooks/useCatalogProducts.js';
import type { CatalogProduct } from '../../features/products/types.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import { routes } from '../../routes.js';
import { mockBackend } from '../../test/mockBackend.js';

function productId(index: number): string {
  return `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

function createProduct(
  index: number,
  category: string,
  name = `Produto ${index}`,
): CatalogProduct {
  return {
    isAvailable: true,
    id: productId(index),
    code: 'Y5ZQC',
    name,
    category,
    collection: null,
    highlights: [],
    pixPrice: 1000,
    basePrice: 1100,
    description: null,
    imageUrl: null,
    images: [],
  };
}

function mockCatalog(products: CatalogProduct[], categories?: string[]) {
  return mockBackend({ products, categories });
}

function getCarouselTitles(): string[] {
  return screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent ?? '');
}

function renderCategoriesPage() {
  const router = createMemoryRouter(routes, {
    initialEntries: [ROUTE_PATHS.categories],
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe('CategoriesPage', () => {
  beforeEach(() => {
    // Sem o cache, cada teste vê o próprio catálogo, e não o do anterior.
    clearCatalogProductsCache();
  });

  it('mostra um carrossel por categoria com os produtos dela', async () => {
    mockCatalog([
      createProduct(1, 'Vestuário', 'Casaco de Lã'),
      createProduct(2, 'Eletrônicos', 'Caixinha de Som'),
      createProduct(3, 'Vestuário', 'Camiseta'),
    ]);
    renderCategoriesPage();

    const clothing = await screen.findByRole('region', { name: 'Vestuário' });
    const electronics = screen.getByRole('region', { name: 'Eletrônicos' });

    expect(
      within(clothing)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Ver todas em Vestuário', 'Casaco de Lã', 'Camiseta']);
    expect(
      within(electronics).getByRole('link', { name: 'Caixinha de Som' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
  });

  it('não mostra carrossel para categoria sem produto', async () => {
    // "Bebidas" existe no ERP, mas nenhum produto do catálogo a usa.
    mockCatalog([createProduct(1, 'Vestuário')]);
    renderCategoriesPage();

    await screen.findByRole('region', { name: 'Vestuário' });

    expect(
      screen.queryByRole('region', { name: 'Bebidas' }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
  });

  it('"Ver todas" abre a vitrine com a categoria filtrada', async () => {
    const user = userEvent.setup();
    mockCatalog([
      createProduct(1, 'Vestuário', 'Casaco de Lã'),
      createProduct(2, 'Eletrônicos', 'Caixinha de Som'),
    ]);
    const router = renderCategoriesPage();

    await user.click(
      await screen.findByRole('link', { name: 'Ver todas em Eletrônicos' }),
    );

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
    expect(
      new URLSearchParams(router.state.location.search).get('categoria'),
    ).toBe('Eletrônicos');
    expect(
      await screen.findByRole('link', { name: 'Caixinha de Som' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Casaco de Lã' }),
    ).not.toBeInTheDocument();
  });

  it(`mostra no máximo ${CAROUSEL_PRODUCT_LIMIT} produtos por carrossel`, async () => {
    mockCatalog(
      Array.from({ length: CAROUSEL_PRODUCT_LIMIT + 3 }, (_, index) =>
        createProduct(index + 1, 'Vestuário'),
      ),
    );
    renderCategoriesPage();

    const list = await screen.findByRole('list', {
      name: 'Produtos em Vestuário',
    });

    expect(within(list).getAllByRole('listitem')).toHaveLength(
      CAROUSEL_PRODUCT_LIMIT,
    );
  });

  it('mostra o catálogo vazio quando não há produtos', async () => {
    mockCatalog([]);
    renderCategoriesPage();

    expect(
      await screen.findByText('Ainda não há produtos no catálogo'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('tenta de novo depois de uma falha ao carregar', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockBackend({ products: new Error('offline') });
    renderCategoriesPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as categorias',
    );

    mockCatalog([createProduct(1, 'Vestuário')]);
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('region', { name: 'Vestuário' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Categorias' })).toHaveFocus();
  });

  it('mostra os carrosséis na ordem da API de categorias', async () => {
    mockCatalog(
      [
        createProduct(1, 'Vestuário'),
        createProduct(2, 'Eletrônicos'),
        createProduct(3, 'Outros'),
      ],
      ['Outros', 'Vestuário', 'Eletrônicos'],
    );
    renderCategoriesPage();

    await screen.findByRole('region', { name: 'Vestuário' });

    await waitFor(() =>
      expect(getCarouselTitles()).toEqual([
        'Outros',
        'Vestuário',
        'Eletrônicos',
      ]),
    );
  });

  it('mostra os carrosséis em ordem alfabética quando a API de categorias falha', async () => {
    mockBackend({
      products: [
        createProduct(1, 'Vestuário'),
        createProduct(2, 'Eletrônicos'),
      ],
      categories: new Error('offline'),
    });
    renderCategoriesPage();

    await screen.findByRole('region', { name: 'Vestuário' });

    expect(getCarouselTitles()).toEqual(['Eletrônicos', 'Vestuário']);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
