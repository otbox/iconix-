import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../features/cart/CartProvider.js';
import {
  loadCartItems,
  saveCartItems,
} from '../../features/cart/cartStorage.js';
import { placeOrder } from '../../features/cart/placeOrder.js';
import type { CatalogProduct } from '../../features/products/types.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import { CartPage } from './CartPage.js';

// A abertura do WhatsApp é testada em placeOrder.test.ts; aqui só importa
// com que pedido ele é chamado e o que a página mostra com o resultado.
const placeOrderResult = vi.hoisted(() => ({
  notice: 'Aviso do envio',
  whatsAppUrl: 'https://wa.me/5511973270076?text=Pedido',
}));
vi.mock('../../features/cart/placeOrder.js', () => ({
  placeOrder: vi.fn(() => placeOrderResult),
}));

// Ids no formato UUID e categorias do enum do backend (PRODUCT_CATEGORIES).
const coat: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000001',
  code: 'LJ-4491',
  name: 'Casaco de Lã',
  category: 'Vestuário',
  collection: null,
  highlights: [],
  pixPrice: 8990,
  basePrice: 9889,
  description: null,
  imageUrl: 'https://cdn.test/casaco.jpg',
  images: [],
};

const charger: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000002',
  code: 'EPSTP',
  name: 'Carregador Rápido USB-C',
  category: 'Eletrônicos',
  collection: null,
  highlights: [],
  pixPrice: 3990,
  basePrice: 4389,
  description: null,
  imageUrl: null,
  images: [],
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
  return loadCartItems().map(({ productId }) => productId);
}

function getCartLine(productName: string): HTMLElement {
  return screen.getByRole('link', { name: productName }).closest('li')!;
}

describe('CartPage', () => {
  beforeEach(() => {
    vi.mocked(placeOrder).mockClear();
  });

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
    expect(
      within(getCartLine(coat.name)).getByText(/R\$\s89,90/),
    ).toBeInTheDocument();
    expect(
      within(getCartLine(charger.name)).getByText(/R\$\s39,90/),
    ).toBeInTheDocument();
    // A referência de cada item, para o cliente citá-lo à loja.
    expect(
      within(getCartLine(coat.name)).getByText('Ref: #LJ-4491'),
    ).toBeInTheDocument();
    expect(
      within(getCartLine(charger.name)).getByText('Ref: #EPSTP'),
    ).toBeInTheDocument();
    // 89,90 + 39,90
    expect(screen.getByText('Total estimado').parentElement).toHaveTextContent(
      /Total estimado\s*R\$\s129,80/,
    );
    expect(document.title).toBe('Carrinho | Loja ES');
  });

  it('shows the subtotal of a product added more than once', async () => {
    saveCartItems([{ productId: coat.id, quantity: 2 }]);
    mockCatalogResponse([coat]);

    renderCartPage();

    await screen.findByRole('link', { name: coat.name });
    const coatLine = getCartLine(coat.name);
    expect(within(coatLine).getByText(/R\$\s179,80/)).toBeInTheDocument();
    expect(within(coatLine).getByText(/2 ×\sR\$\s89,90/)).toBeInTheDocument();
    expect(screen.getByText('Total estimado').parentElement).toHaveTextContent(
      /R\$\s179,80/,
    );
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
    // O botão sumiu com a linha: o foco vai para o "Remover" da linha que
    // ficou no lugar dela, e a remoção é anunciada para o leitor de tela.
    expect(
      screen.getByRole('button', {
        name: `Remover ${charger.name} do carrinho`,
      }),
    ).toHaveFocus();
    expect(
      screen.getByText(`${coat.name} removido do carrinho. Resta 1 item.`),
    ).toHaveAttribute('role', 'status');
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

  it('sends the assembled order when "Pedir" is used', async () => {
    const user = userEvent.setup();
    saveCartItems([
      { productId: coat.id, quantity: 1 },
      { productId: charger.id, quantity: 2 },
    ]);
    mockCatalogResponse([coat, charger]);
    renderCartPage();

    await user.click(await screen.findByRole('button', { name: 'Pedir' }));

    expect(placeOrder).toHaveBeenCalledWith({
      items: [
        {
          productId: coat.id,
          name: coat.name,
          quantity: 1,
          unitPriceInCents: 8990,
        },
        {
          productId: charger.id,
          name: charger.name,
          quantity: 2,
          unitPriceInCents: 3990,
        },
      ],
      // 89,90 + 2 × 39,90
      totalInCents: 16970,
    });
    expect(screen.getByText('Aviso do envio')).toHaveAttribute(
      'role',
      'status',
    );
  });

  it('offers a link to open WhatsApp after "Pedir", keeping the cart', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    mockCatalogResponse([coat]);
    renderCartPage();
    const openWhatsAppLinkName = 'Abrir o WhatsApp';
    expect(
      screen.queryByRole('link', { name: openWhatsAppLinkName }),
    ).not.toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Pedir' }));

    const openWhatsAppLink = screen.getByRole('link', {
      name: openWhatsAppLinkName,
    });
    expect(openWhatsAppLink).toHaveAttribute(
      'href',
      placeOrderResult.whatsAppUrl,
    );
    expect(openWhatsAppLink).toHaveAttribute('target', '_blank');
    expect(openWhatsAppLink).toHaveAttribute('rel', 'noopener noreferrer');
    // O cliente pode voltar sem ter enviado: o carrinho continua igual.
    expect(screen.getByRole('link', { name: coat.name })).toBeInTheDocument();
    expect(getSavedProductIds()).toEqual([coat.id]);
  });

  it('asks whether the order was sent after "Pedir", without emptying the cart', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    mockCatalogResponse([coat]);
    renderCartPage();
    expect(
      screen.queryByRole('group', { name: 'Pedido enviado?' }),
    ).not.toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Pedir' }));

    const clearPrompt = screen.getByRole('group', { name: 'Pedido enviado?' });
    expect(
      within(clearPrompt).getByRole('button', { name: 'Limpar carrinho' }),
    ).toBeInTheDocument();
    expect(
      within(clearPrompt).getByRole('button', { name: 'Manter itens' }),
    ).toBeInTheDocument();
    // Nada é limpo sem o cliente confirmar.
    expect(getSavedProductIds()).toEqual([coat.id]);
  });

  it('empties the cart when the customer confirms the order was sent', async () => {
    const user = userEvent.setup();
    saveCartItems([
      { productId: coat.id, quantity: 1 },
      { productId: charger.id, quantity: 2 },
    ]);
    mockCatalogResponse([coat, charger]);
    renderCartPage();

    await user.click(await screen.findByRole('button', { name: 'Pedir' }));
    await user.click(screen.getByRole('button', { name: 'Limpar carrinho' }));

    expect(getSavedProductIds()).toEqual([]);
    expect(screen.getByText('Seu carrinho está vazio')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Abrir o WhatsApp' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Carrinho limpo.')).toHaveAttribute(
      'role',
      'status',
    );
    expect(screen.getByRole('heading', { name: 'Carrinho' })).toHaveFocus();
  });

  it('keeps the items and the WhatsApp link when the customer chooses "Manter itens"', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    mockCatalogResponse([coat]);
    renderCartPage();

    await user.click(await screen.findByRole('button', { name: 'Pedir' }));
    await user.click(screen.getByRole('button', { name: 'Manter itens' }));

    expect(
      screen.queryByRole('group', { name: 'Pedido enviado?' }),
    ).not.toBeInTheDocument();
    expect(getSavedProductIds()).toEqual([coat.id]);
    expect(
      screen.getByRole('link', { name: 'Abrir o WhatsApp' }),
    ).toHaveFocus();

    // Um novo "Pedir" pergunta de novo.
    await user.click(screen.getByRole('button', { name: 'Pedir' }));

    expect(
      screen.getByRole('group', { name: 'Pedido enviado?' }),
    ).toBeInTheDocument();
  });

  it('takes the WhatsApp link away when an item is removed after "Pedir"', async () => {
    const user = userEvent.setup();
    saveCartItems([
      { productId: coat.id, quantity: 1 },
      { productId: charger.id, quantity: 1 },
    ]);
    mockCatalogResponse([coat, charger]);
    renderCartPage();

    await user.click(await screen.findByRole('button', { name: 'Pedir' }));
    await user.click(
      screen.getByRole('button', { name: `Remover ${coat.name} do carrinho` }),
    );

    // O link levaria o pedido com o casaco, que acabou de sair.
    expect(
      screen.queryByRole('link', { name: 'Abrir o WhatsApp' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Aviso do envio')).not.toBeInTheDocument();
  });

  it('increases and decreases the quantity of an item, updating the subtotal and the total', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    mockCatalogResponse([coat]);
    renderCartPage();
    await screen.findByRole('link', { name: coat.name });
    const quantity = screen.getByRole('group', {
      name: `Quantidade de ${coat.name}`,
    });

    await user.click(
      screen.getByRole('button', {
        name: `Aumentar quantidade de ${coat.name}`,
      }),
    );
    await user.click(
      screen.getByRole('button', {
        name: `Aumentar quantidade de ${coat.name}`,
      }),
    );

    expect(quantity).toHaveTextContent('3');
    expect(loadCartItems()).toEqual([{ productId: coat.id, quantity: 3 }]);
    expect(
      within(getCartLine(coat.name)).getByText(/3 ×\sR\$\s89,90/),
    ).toBeInTheDocument();
    // 3 × 89,90
    expect(screen.getByText('Total estimado').parentElement).toHaveTextContent(
      /R\$\s269,70/,
    );
    expect(screen.getByText(`Quantidade de ${coat.name}: 3.`)).toHaveAttribute(
      'role',
      'status',
    );

    await user.click(
      screen.getByRole('button', {
        name: `Diminuir quantidade de ${coat.name}`,
      }),
    );

    expect(quantity).toHaveTextContent('2');
    expect(loadCartItems()).toEqual([{ productId: coat.id, quantity: 2 }]);
  });

  it('keeps the item with quantity 1 when "−" is used at 1', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    mockCatalogResponse([coat]);
    renderCartPage();
    const decreaseButton = await screen.findByRole('button', {
      name: `Diminuir quantidade de ${coat.name}`,
    });
    expect(decreaseButton).toHaveAttribute('aria-disabled', 'true');

    await user.click(decreaseButton);

    // Para tirar o produto, o cliente usa o "Remover".
    expect(loadCartItems()).toEqual([{ productId: coat.id, quantity: 1 }]);
    expect(screen.getByRole('link', { name: coat.name })).toBeInTheDocument();
    expect(decreaseButton).toHaveFocus();
  });

  it('sends the new quantity after it changes, taking the old WhatsApp link away', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    mockCatalogResponse([coat]);
    renderCartPage();

    await user.click(await screen.findByRole('button', { name: 'Pedir' }));
    await user.click(
      screen.getByRole('button', {
        name: `Aumentar quantidade de ${coat.name}`,
      }),
    );

    // O link levaria o pedido com a quantidade antiga.
    expect(
      screen.queryByRole('link', { name: 'Abrir o WhatsApp' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pedir' }));

    expect(placeOrder).toHaveBeenLastCalledWith({
      items: [
        {
          productId: coat.id,
          name: coat.name,
          quantity: 2,
          unitPriceInCents: 8990,
        },
      ],
      totalInCents: 17980,
    });
  });

  it('leaves the products that left the catalog out of the order', async () => {
    const user = userEvent.setup();
    saveCartItems([
      { productId: REMOVED_PRODUCT_ID, quantity: 1 },
      { productId: coat.id, quantity: 1 },
    ]);
    mockCatalogResponse([coat]);
    renderCartPage();

    await user.click(await screen.findByRole('button', { name: 'Pedir' }));

    expect(placeOrder).toHaveBeenCalledWith({
      items: [
        {
          productId: coat.id,
          name: coat.name,
          quantity: 1,
          unitPriceInCents: 8990,
        },
      ],
      totalInCents: 8990,
    });
  });

  it('disables "Pedir" when every product left the catalog', async () => {
    saveCartItems([{ productId: REMOVED_PRODUCT_ID, quantity: 1 }]);
    mockCatalogResponse([coat]);

    renderCartPage();

    await screen.findByText('Um produto do seu carrinho saiu do catálogo');
    expect(screen.getByRole('button', { name: 'Pedir' })).toBeDisabled();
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
    expect(
      screen.queryByRole('button', { name: 'Pedir' }),
    ).not.toBeInTheDocument();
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
    expect(screen.getByRole('heading', { name: 'Carrinho' })).toHaveFocus();
    expect(
      screen.getByText(
        `${coat.name} removido do carrinho. O carrinho ficou vazio.`,
      ),
    ).toBeInTheDocument();
  });

  it('moves the focus to the next "Remover", or to the previous one after the last item', async () => {
    const user = userEvent.setup();
    const products = ['Anel', 'Brinco', 'Colar', 'Pulseira'].map(
      (name, index): CatalogProduct => ({
        isAvailable: true,
        id: `00000000-0000-4000-8000-00000000001${index}`,
        code: 'Y5ZQC',
        name,
        category: 'Outros',
        collection: null,
        highlights: [],
        pixPrice: 1000,
        basePrice: 1100,
        description: null,
        imageUrl: null,
        images: [],
      }),
    );
    saveCartItems(
      products.map((product) => ({ productId: product.id, quantity: 1 })),
    );
    mockCatalogResponse(products);
    renderCartPage();

    // Tira o do meio: o foco vai para o seguinte (não para o primeiro).
    await user.click(
      await screen.findByRole('button', { name: 'Remover Brinco do carrinho' }),
    );
    expect(
      screen.getByRole('button', { name: 'Remover Colar do carrinho' }),
    ).toHaveFocus();

    // Tira o último: o foco vai para o anterior.
    await user.click(
      screen.getByRole('button', { name: 'Remover Pulseira do carrinho' }),
    );
    expect(
      screen.getByRole('button', { name: 'Remover Colar do carrinho' }),
    ).toHaveFocus();
  });

  it('announces each removal, even of two products that left the catalog', async () => {
    const user = userEvent.setup();
    saveCartItems([
      { productId: REMOVED_PRODUCT_ID, quantity: 1 },
      { productId: '00000000-0000-4000-8000-000000000098', quantity: 1 },
      { productId: coat.id, quantity: 1 },
    ]);
    mockCatalogResponse([coat]);
    renderCartPage();
    const removeUnavailableName =
      'Remover do carrinho o produto que saiu do catálogo';

    await user.click(
      (
        await screen.findAllByRole('button', { name: removeUnavailableName })
      )[0],
    );
    expect(
      screen.getByText(
        'Produto que saiu do catálogo removido do carrinho. Restam 2 itens.',
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: removeUnavailableName }),
    );
    expect(
      screen.getByText(
        'Produto que saiu do catálogo removido do carrinho. Resta 1 item.',
      ),
    ).toBeInTheDocument();
  });

  it('blocks "Pedir" while the cart has a sold out item, until it is removed', async () => {
    const user = userEvent.setup();
    const soldOutCoat = { ...coat, isAvailable: false };
    saveCartItems([
      { productId: soldOutCoat.id, quantity: 1 },
      { productId: charger.id, quantity: 1 },
    ]);
    mockCatalogResponse([soldOutCoat, charger]);

    renderCartPage();

    await screen.findByRole('link', { name: coat.name });
    const coatLine = getCartLine(coat.name);
    expect(within(coatLine).getByText(/Esgotado/)).toBeInTheDocument();
    // Sem preço, e fora do total estimado.
    expect(within(coatLine).queryByText(/R\$/)).not.toBeInTheDocument();
    expect(screen.getByText('Total estimado').parentElement).toHaveTextContent(
      /R\$\s39,90/,
    );
    const orderButton = screen.getByRole('button', { name: 'Pedir' });
    expect(orderButton).toBeDisabled();
    expect(orderButton).toHaveAccessibleDescription(
      'Há produtos esgotados no carrinho. Remova-os para fazer o pedido.',
    );

    await user.click(
      within(coatLine).getByRole('button', {
        name: `Remover ${coat.name} do carrinho`,
      }),
    );

    expect(screen.getByRole('button', { name: 'Pedir' })).toBeEnabled();
    expect(screen.queryByText(/produtos esgotados/)).not.toBeInTheDocument();
    expect(getSavedProductIds()).toEqual([charger.id]);
  });

  it('shows a loading state while the catalog loads', () => {
    saveCartItems([{ productId: coat.id, quantity: 1 }]);
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}));

    renderCartPage();

    expect(screen.getByText('Carregando carrinho…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pedir' })).toBeDisabled();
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
    expect(screen.getByRole('button', { name: 'Pedir' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('link', { name: coat.name }),
    ).toBeInTheDocument();
    // O botão sumiu com a mensagem de erro; o foco ficou no título.
    expect(screen.getByRole('heading', { name: 'Carrinho' })).toHaveFocus();
  });
});
