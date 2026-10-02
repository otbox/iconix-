import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../features/cart/CartProvider.js';
import {
  CART_STORAGE_KEY,
  saveCartItems,
} from '../../features/cart/cartStorage.js';
import type { CatalogProduct } from '../../features/products/types.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import { CartPage } from './CartPage.js';

// Ids no formato UUID e categorias do enum do backend (PRODUCT_CATEGORIES).
const coat: CatalogProduct = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Casaco de Lã',
  category: 'Vestuário',
  sellingPrice: 8990,
  description: null,
  imageUrl: 'https://cdn.test/casaco.jpg',
};

const charger: CatalogProduct = {
  id: '00000000-0000-4000-8000-000000000002',
  name: 'Carregador Rápido USB-C',
  category: 'Eletrônicos',
  sellingPrice: 3990,
  description: null,
  imageUrl: null,
};

const REMOVED_PRODUCT_ID = '00000000-0000-4000-8000-000000000099';

function mockCatalogResponse(products: CatalogProduct[]) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify(products))),
    );
}

function renderCartPage() {
  const router = createMemoryRouter(
    [
      { path: ROUTE_PATHS.cart, element: <CartPage /> },
      { path: ROUTE_PATHS.home, element: <p>Vitrine</p> },
      { path: ROUTE_PATHS.productDetails, element: <p>Produto</p> },
    ],
    { initialEntries: [ROUTE_PATHS.cart] },
  );
  render(<RouterProvider router={router} />, { wrapper: CartProvider });
  return router;
}

function getSavedProductIds(): string[] {
  const savedItems: { productId: string }[] = JSON.parse(
    localStorage.getItem(CART_STORAGE_KEY) ?? '[]',
  );
  return savedItems.map(({ productId }) => productId);
}

describe('CartPage', () => {
  it('lists each item with its price and the estimated total', async () => {
    saveCartItems([
      { productId: coat.id, quantity: 1 },
      { productId: charger.id, quantity: 1 },
    ]);
    mockCatalogResponse([coat, charger]);

    renderCartPage();

    expect(
      await screen.findByRole('link', { name: coat.name }),
    ).toHaveAttribute('href', `/produtos/${coat.id}`);
    expect(
      screen.getByRole('link', { name: charger.name }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: coat.name })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    // 89,90 + 39,90
    expect(screen.getByText('Total estimado').parentElement).toHaveTextContent(
      /Total estimado\s*R\$\s129,80/,
    );
    expect(document.title).toBe('Carrinho | Loja ES');
  });

  it('removes an item, updating the list and the total', async () => {
    const user = userEvent.setup();
    saveCartItems([
      { productId: coat.id, quantity: 1 },
      { productId: charger.id, quantity: 1 },
    ]);
    mockCatalogResponse([coat, charger]);
    renderCartPage();

    await user.click(
      await screen.findByRole('button', {
        name: `Remover ${coat.name} do carrinho`,
      }),
    );

    expect(
      screen.queryByRole('link', { name: coat.name }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Total estimado').parentElement).toHaveTextContent(
      /R\$\s39,90/,
    );
    expect(getSavedProductIds()).toEqual([charger.id]);
    // O botão sumiu com a linha: o foco vai para o título e a remoção é
    // anunciada para o leitor de tela.
    expect(screen.getByRole('heading', { name: 'Carrinho' })).toHaveFocus();
    expect(
      screen.getByText(`${coat.name} removido do carrinho`),
    ).toBeInTheDocument();
  });

  it('shows a product that left the catalog apart, out of the total', async () => {
    const user = userEvent.setup();
    saveCartItems([
      { productId: REMOVED_PRODUCT_ID, quantity: 1 },
      { productId: coat.id, quantity: 1 },
    ]);
    mockCatalogResponse([coat]);
    renderCartPage();

    const unavailableItem = (
      await screen.findByText('Um produto do seu carrinho saiu do catálogo')
    ).closest('li')!;
    expect(screen.getByText('Total estimado').parentElement).toHaveTextContent(
      /R\$\s89,90/,
    );

    await user.click(
      within(unavailableItem).getByRole('button', { name: /Remover/ }),
    );

    expect(
      screen.queryByText('Um produto do seu carrinho saiu do catálogo'),
    ).not.toBeInTheDocument();
    expect(getSavedProductIds()).toEqual([coat.id]);
  });

  it('shows the empty cart message with a way back to the showcase', async () => {
    mockCatalogResponse([coat]);

    renderCartPage();

    expect(
      screen.getByRole('heading', { name: 'Carrinho' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Seu carrinho está vazio')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voltar para a vitrine' }),
    ).toHaveAttribute('href', ROUTE_PATHS.home);
  });

  it('shows the empty message after the last item is removed', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    mockCatalogResponse([coat]);
    renderCartPage();

    await user.click(
      await screen.findByRole('button', {
        name: `Remover ${coat.name} do carrinho`,
      }),
    );

    expect(screen.getByText('Seu carrinho está vazio')).toBeInTheDocument();
  });

  it('shows a loading state while the catalog loads', () => {
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}));

    renderCartPage();

    expect(screen.getByText('Carregando carrinho…')).toBeInTheDocument();
  });

  it('shows an error with a retry, keeping the saved items', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify([coat])));
    renderCartPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o carrinho',
    );
    expect(getSavedProductIds()).toEqual([coat.id]);

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('link', { name: coat.name }),
    ).toBeInTheDocument();
  });
});
