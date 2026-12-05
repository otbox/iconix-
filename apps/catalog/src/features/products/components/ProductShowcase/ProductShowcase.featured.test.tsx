import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { mockBackend } from '../../../../test/mockBackend.js';
import { CartProvider } from '../../../cart/CartProvider.js';
import type { CatalogProduct } from '../../types.js';
import { ProductShowcase } from './ProductShowcase.js';

// "Destaques da Semana": destaque manual, marcado no ERP (isFeatured).

function createProduct(
  index: number,
  name: string,
  category: string,
  isFeatured = false,
): CatalogProduct {
  const id = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
  return {
    isAvailable: true,
    isFeatured,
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

// 10 produtos, 2 deles em destaque (um em cada categoria).
function buildCatalog(featuredNames: string[]): CatalogProduct[] {
  const products: [string, string][] = [
    ['Casaco de Lã', 'Vestuário'],
    ['Mouse Simples com Fio', 'Eletrônicos'],
    ['Caixinha de Som BT', 'Eletrônicos'],
    ['Anel Dourado', 'Outros'],
    ['Carregador Rápido', 'Eletrônicos'],
    ['Suéter Tricô Grafite', 'Vestuário'],
    ['Relógio Simples', 'Outros'],
    ['Fone de Ouvido', 'Eletrônicos'],
    ['Cachecol Listrado', 'Vestuário'],
    ['Pulseira Prata', 'Outros'],
  ];
  return products.map(([name, category], index) =>
    createProduct(index + 1, name, category, featuredNames.includes(name)),
  );
}

// Todas as rotas da vitrine (produtos, loja e categorias), como nos outros
// testes: um mockResolvedValueOnce só seria consumido pela primeira delas.
function mockCatalogResponse(products: CatalogProduct[]) {
  mockBackend({ products });
}

function renderShowcase(initialPath = '/') {
  const router = createMemoryRouter(
    [{ path: '/', element: <ProductShowcase /> }],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />, { wrapper: CartProvider });
}

function getProductNames(): string[] {
  return screen
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent ?? '');
}

describe('ProductShowcase: Destaques da Semana', () => {
  it('without filters, lists only the 2 featured products of 10, with their count', async () => {
    mockCatalogResponse(
      buildCatalog(['Caixinha de Som BT', 'Suéter Tricô Grafite']),
    );

    renderShowcase();

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Destaques da Semana',
      }),
    ).toBeInTheDocument();
    expect(getProductNames()).toEqual([
      'Caixinha de Som BT',
      'Suéter Tricô Grafite',
    ]);
    expect(screen.getByText('2 itens')).toHaveAttribute('role', 'status');
    expect(
      screen.queryByRole('heading', { name: 'Todos os produtos' }),
    ).not.toBeInTheDocument();
  });

  it('counts a single featured product as "1 item"', async () => {
    mockCatalogResponse(buildCatalog(['Relógio Simples']));

    renderShowcase();

    expect(
      await screen.findByRole('heading', { name: 'Destaques da Semana' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toEqual(['Relógio Simples']);
    expect(screen.getByText('1 item')).toBeInTheDocument();
  });

  it('with the "Eletrônicos" filter, lists every product of the category, featured or not', async () => {
    mockCatalogResponse(buildCatalog(['Caixinha de Som BT', 'Casaco de Lã']));

    renderShowcase('/?categoria=Eletr%C3%B4nicos');

    expect(
      await screen.findByRole('heading', { name: 'Eletrônicos' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toEqual([
      'Mouse Simples com Fio',
      'Caixinha de Som BT',
      'Carregador Rápido',
      'Fone de Ouvido',
    ]);
    expect(
      screen.getByText('4 produtos encontrados', { exact: false }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Destaques da Semana' }),
    ).not.toBeInTheDocument();
  });

  it('with a search, lists every match, featured or not', async () => {
    mockCatalogResponse(buildCatalog(['Casaco de Lã']));

    renderShowcase('/?busca=ca');

    expect(
      await screen.findByRole('heading', { name: 'Resultados da busca' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toEqual(
      expect.arrayContaining([
        'Casaco de Lã',
        'Caixinha de Som BT',
        'Carregador Rápido',
        'Cachecol Listrado',
      ]),
    );
  });

  it('goes back to the featured products when the category filter is cleared', async () => {
    const user = userEvent.setup();
    mockCatalogResponse(buildCatalog(['Anel Dourado']));
    renderShowcase('/?categoria=Vestu%C3%A1rio');

    expect(
      await screen.findByRole('heading', { name: 'Vestuário' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Todos' }));

    expect(
      screen.getByRole('heading', { name: 'Destaques da Semana' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toEqual(['Anel Dourado']);
  });

  it('without any featured product, shows every product under "Todos os produtos", not an empty block', async () => {
    mockCatalogResponse(buildCatalog([]));

    renderShowcase();

    expect(
      await screen.findByRole('heading', { name: 'Todos os produtos' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toHaveLength(10);
    expect(screen.getByText('10 itens')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Destaques da Semana' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Nenhum produto disponível'),
    ).not.toBeInTheDocument();
  });

  it('treats a product without isFeatured (older backend) as not featured', async () => {
    const withoutFlag = buildCatalog([]).map((product) => {
      const copy: Partial<CatalogProduct> = { ...product };
      delete copy.isFeatured;
      return copy;
    });
    // Simula o backend antigo: a resposta chega sem o campo.
    mockCatalogResponse(withoutFlag as CatalogProduct[]);

    renderShowcase();

    expect(
      await screen.findByRole('heading', { name: 'Todos os produtos' }),
    ).toBeInTheDocument();
    expect(getProductNames()).toHaveLength(10);
  });
});
