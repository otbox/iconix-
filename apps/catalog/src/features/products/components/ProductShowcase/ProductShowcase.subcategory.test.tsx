import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { CartProvider } from '../../../cart/CartProvider.js';
import { mockBackend } from '../../../../test/mockBackend.js';
import type { CatalogProduct } from '../../types.js';
import { ProductShowcase } from './ProductShowcase.js';

function createProduct(
  index: number,
  name: string,
  category: string,
  subcategory: string | null,
): CatalogProduct {
  const id = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
  return {
    isAvailable: true,
    id,
    code: 'Y5ZQC',
    name,
    category,
    subcategoryId: subcategory ? `sub-${subcategory}` : null,
    subcategory,
    collection: null,
    highlights: [],
    images: [],
    pixPrice: 1990,
    basePrice: 2090,
    description: null,
    imageUrl: `https://cdn.test/${id}.jpg`,
  };
}

const catalogProducts = [
  createProduct(1, 'Cabo USB-C 1m', 'Cabos', 'Type-C'),
  createProduct(2, 'Cabo Turbo Motorola', 'Cabos', 'Motorola'),
  createProduct(3, 'Cabo USB-C 2m', 'Cabos', 'Type-C'),
  createProduct(4, 'Cabo Genérico', 'Cabos', null),
  createProduct(5, 'Anel Dourado', 'Outros', null),
];

function renderShowcase(initialPath = '/') {
  const router = createMemoryRouter(
    [{ path: '/', element: <ProductShowcase /> }],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />, { wrapper: CartProvider });
  return router;
}

function getProductNames(): string[] {
  return screen
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent ?? '');
}

function querySubcategoryGroup(category: string): HTMLElement | null {
  return screen.queryByRole('group', { name: `Subcategorias de ${category}` });
}

describe('ProductShowcase subcategories', () => {
  it('shows the subcategories when a category with subcategories is chosen', async () => {
    const user = userEvent.setup();
    mockBackend({ products: catalogProducts });
    renderShowcase();

    await user.click(await screen.findByRole('button', { name: 'Cabos' }));

    const group = querySubcategoryGroup('Cabos');
    expect(group).not.toBeNull();
    expect(
      within(group!)
        .getAllByRole('button')
        .map((chip) => chip.textContent),
    ).toEqual(['Todas', 'Motorola', 'Type-C']);
    // "Todas" mostra a categoria inteira, inclusive o produto sem subcategoria.
    expect(
      within(group!).getByRole('button', { name: 'Todas' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(getProductNames()).toHaveLength(4);
  });

  it('lists only the products of the chosen subcategory', async () => {
    const user = userEvent.setup();
    mockBackend({ products: catalogProducts });
    const router = renderShowcase('/?categoria=Cabos');

    const group = await screen.findByRole('group', {
      name: 'Subcategorias de Cabos',
    });
    await user.click(within(group).getByRole('button', { name: 'Type-C' }));

    expect(getProductNames()).toEqual(['Cabo USB-C 1m', 'Cabo USB-C 2m']);
    expect(router.state.location.search).toBe(
      '?categoria=Cabos&subcategoria=Type-C',
    );
    expect(screen.getByText(/^2 produtos encontrados$/)).toHaveTextContent(
      '2 produtos encontrados em Cabos, Type-C',
    );
  });

  it('lists the products directly for a category without subcategories', async () => {
    mockBackend({ products: catalogProducts });
    renderShowcase('/?categoria=Outros');

    expect(
      await screen.findByRole('heading', { name: 'Outros' }),
    ).toBeInTheDocument();
    expect(querySubcategoryGroup('Outros')).toBeNull();
    expect(getProductNames()).toEqual(['Anel Dourado']);
  });

  it('drops the subcategory when the customer changes the category', async () => {
    const user = userEvent.setup();
    mockBackend({ products: catalogProducts });
    const router = renderShowcase('/?categoria=Cabos&subcategoria=Type-C');

    await screen.findByRole('group', { name: 'Subcategorias de Cabos' });
    await user.click(
      within(
        screen.getByRole('group', { name: 'Filtrar por categoria' }),
      ).getByRole('button', { name: 'Outros' }),
    );

    expect(router.state.location.search).toBe('?categoria=Outros');
    expect(getProductNames()).toEqual(['Anel Dourado']);
  });

  it('ignores a subcategory in the URL that does not exist in the category', async () => {
    mockBackend({ products: catalogProducts });
    renderShowcase('/?categoria=Cabos&subcategoria=Inexistente');

    const group = await screen.findByRole('group', {
      name: 'Subcategorias de Cabos',
    });
    expect(
      within(group).getByRole('button', { name: 'Todas' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(getProductNames()).toHaveLength(4);
  });

  it('removes only the subcategory with its badge, keeping the category', async () => {
    const user = userEvent.setup();
    mockBackend({ products: catalogProducts });
    const router = renderShowcase('/?categoria=Cabos&subcategoria=Motorola');

    await user.click(
      await screen.findByRole('button', { name: 'Remover filtro Motorola' }),
    );

    expect(router.state.location.search).toBe('?categoria=Cabos');
    expect(getProductNames()).toHaveLength(4);
  });
});
