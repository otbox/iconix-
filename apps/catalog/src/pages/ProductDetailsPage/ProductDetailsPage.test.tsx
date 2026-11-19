import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../features/cart/CartProvider.js';
import {
  loadCartItems,
  saveCartItems,
} from '../../features/cart/cartStorage.js';
import type { CatalogProduct } from '../../features/products/types.js';
import { getMapsUrl, STORE_INFO } from '../../features/store/storeInfo.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import { mockProductExtras } from '../../test/mockProductExtras.js';
import { ProductDetailsPage } from './ProductDetailsPage.js';

vi.mock('../../features/products/placeholders/productExtras.js', {
  spy: true,
});

// Ids no formato UUID e categorias do enum do backend (PRODUCT_CATEGORIES).
const watch: CatalogProduct = {
  isAvailable: true,
  id: '6d9b1c2e-3f4a-4b5c-8d6e-7f8091a2b3c4',
  code: 'RL-065',
  name: 'Relógio Simples',
  category: 'Outros',
  collection: null,
  highlights: [],
  pixPrice: 6500,
  basePrice: 7150,
  description: 'Relógio de pulso analógico, resistente e confortável.',
  imageUrl: 'https://cdn.test/relogio.jpg',
  images: [],
};

// A promoção vem do backend (onSale, abaixo), assim como a coleção, as
// características e as fotos. Em promoção, a Caixinha sai de R$ 119,90,
// com 3 destaques e 3 fotos; o Carregador sai de R$ 49,90, sem destaques e
// com uma foto só.
const speaker: CatalogProduct = {
  isAvailable: true,
  id: '3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f',
  code: 'Y5ZQC',
  name: 'Caixinha de Som BT',
  category: 'Eletrônicos',
  collection: 'Coleção Essencial',
  highlights: [
    'Conexão Bluetooth 5.0 estável',
    'Bateria durável com até 8 horas de uso',
    "Resistente a respingos d'água",
  ],
  pixPrice: 9990,
  basePrice: 10989,
  description: 'Caixinha de som sem fio com conexão rápida.',
  imageUrl: 'https://cdn.test/caixinha.jpg',
  images: [
    'https://cdn.test/caixinha.jpg',
    'https://cdn.test/caixinha-2.jpg',
    'https://cdn.test/caixinha-3.jpg',
  ],
};

const charger: CatalogProduct = {
  isAvailable: true,
  id: '7e8f9a0b-1c2d-4e3f-8a4b-5c6d7e8f9a0b',
  code: 'Y5ZQC',
  name: 'Carregador Rápido',
  category: 'Eletrônicos',
  collection: null,
  highlights: [],
  pixPrice: 3990,
  basePrice: 4389,
  description: null,
  imageUrl: 'https://cdn.test/carregador.jpg',
  images: [],
};

const ring: CatalogProduct = {
  isAvailable: true,
  id: '0e1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b',
  code: 'Y5ZQC',
  name: 'Anel Dourado',
  category: 'Outros',
  collection: null,
  highlights: [],
  pixPrice: 2990,
  basePrice: 3289,
  description: null,
  imageUrl: null,
  images: [],
};

// Como o backend manda um produto em promoção até 20/11: os preços em vigor
// já são os promocionais e o normal vem em originalPrice/originalPixPrice.
function onSale(
  product: CatalogProduct,
  originalPixPrice: number,
): CatalogProduct {
  return {
    ...product,
    originalPrice: Math.round(originalPixPrice * 1.1),
    originalPixPrice,
    promotionEndsAt: '2026-11-21T02:59:59.999Z',
  };
}

const speakerOnSale = onSale(speaker, 11990);
const chargerOnSale = onSale(charger, 4990);

function mockCatalogResponse(products: CatalogProduct[]) {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    new Response(JSON.stringify(products)),
  );
}

function renderDetailsPage(productId: string) {
  const router = createMemoryRouter(
    [
      { path: ROUTE_PATHS.productDetails, element: <ProductDetailsPage /> },
      { path: ROUTE_PATHS.home, element: <p>Vitrine</p> },
      { path: ROUTE_PATHS.cart, element: <p>Carrinho</p> },
    ],
    { initialEntries: [`/produtos/${productId}`] },
  );
  // Como no AppLayout, a página fica dentro do carrinho.
  render(<RouterProvider router={router} />, { wrapper: CartProvider });
  return router;
}

describe('ProductDetailsPage', () => {
  it('shows "Categoria • Coleção" and the real highlights of a regular product', async () => {
    mockCatalogResponse([speaker]);

    renderDetailsPage(speaker.id);

    expect(
      await screen.findByText('Eletrônicos • Coleção Essencial'),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole('list', { name: 'Destaques do produto' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(3);
  });

  it('shows only the category and no highlights block without them', async () => {
    mockCatalogResponse([watch]);

    renderDetailsPage(watch.id);

    expect(await screen.findByText('Outros')).toBeInTheDocument();
    expect(screen.queryByText(/Outros •/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: 'Destaques do produto' }),
    ).not.toBeInTheDocument();
  });

  it('shows the photo, name, price and description of the product', async () => {
    mockCatalogResponse([watch, ring]);

    renderDetailsPage(watch.id);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/R\$\s65,00/)).toBeInTheDocument();
    expect(
      screen.getByText('Relógio de pulso analógico, resistente e confortável.'),
    ).toBeInTheDocument();
    expect(document.title).toBe('Relógio Simples | Loja ES');
  });

  it('keeps the focus on the page when "Tentar novamente" is used', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify([watch])));
    renderDetailsPage(watch.id);

    await user.click(
      await screen.findByRole('button', { name: 'Tentar novamente' }),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: watch.name }),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveFocus();
  });

  it('shares the product link with the same title as the tab', async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      value: share,
      configurable: true,
    });
    mockCatalogResponse([watch, ring]);
    renderDetailsPage(watch.id);

    await user.click(
      await screen.findByRole('button', { name: 'Compartilhar produto' }),
    );

    expect(share).toHaveBeenCalledWith({
      title: 'Relógio Simples | Loja ES',
      url: `${window.location.origin}/produtos/${watch.id}`,
    });
  });

  it('shows a regular product as in the Figma, with stock, reference, price and store info', async () => {
    mockCatalogResponse([watch, ring]);

    renderDetailsPage(watch.id);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Relógio Simples' }),
    ).toBeInTheDocument();
    // A mesma faixa de horário da vitrine.
    expect(screen.getByText('Loja Aberta')).toBeInTheDocument();
    expect(screen.getByText('Hoje até 18h')).toBeInTheDocument();
    expect(screen.getByText('Em Estoque')).toBeInTheDocument();
    expect(screen.getByText('Outros')).toBeInTheDocument();
    expect(screen.getByText('Ref: #RL-065')).toBeInTheDocument();
    expect(screen.getByText(/^R\$\s65,00$/)).toBeInTheDocument();
    // Só o preço real, sem o parcelamento fixo do Figma (#279).
    expect(screen.queryByText(/em até|sem juros|×/)).not.toBeInTheDocument();
    expect(screen.getByText(/^R\$\s71,50 no cartão$/)).toBeInTheDocument();
    expect(screen.getByText('Garantia Loja ES')).toBeInTheDocument();
    expect(
      screen.getByText('Até 30 dias, só defeitos de fábrica'),
    ).toBeInTheDocument();
    expect(screen.getByText('Retirada Local')).toBeInTheDocument();
    // O endereço vem do .env (VITE_STORE_PICKUP_ADDRESS) ou, sem ele, do padrão
    // (coberto em storeInfo.test.ts): o teste vale com qualquer um dos dois.
    const { pickupAddress } = STORE_INFO;
    const mapLink = screen.getByRole('link', {
      name: `Ver ${pickupAddress} no mapa (abre em nova aba)`,
    });
    expect(mapLink).toHaveTextContent(pickupAddress);
    expect(mapLink).toHaveAttribute('href', getMapsUrl(pickupAddress));
    expect(mapLink).toHaveAttribute('target', '_blank');
    expect(
      screen.queryByText(/Atendimento humanizado/),
    ).not.toBeInTheDocument();
    // Só o produto em promoção tem selo de oferta e foto ampliada.
    expect(screen.queryByText('Oferta Ativa')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ampliar foto' }),
    ).not.toBeInTheDocument();
  });

  it('shows a product on sale with the offer, the old price struck through and the savings', async () => {
    mockCatalogResponse([speakerOnSale]);

    renderDetailsPage(speaker.id);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Caixinha de Som BT',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Loja Aberta')).toBeInTheDocument();
    expect(screen.getByText('Hoje até 18h')).toBeInTheDocument();
    expect(screen.getByText('Oferta Ativa')).toBeInTheDocument();
    expect(screen.getByText('Promoção')).toBeInTheDocument();
    expect(screen.getByText(/^R\$\s119,90$/).tagName).toBe('S');
    expect(screen.getByText(/^R\$\s99,90$/)).toBeInTheDocument();
    expect(
      screen.getByText(/^Economia de R\$\s20,00 • Válido até 20\/11$/),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole('list', { name: 'Destaques do produto' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(
      screen.getByText('Até 30 dias, só defeitos de fábrica'),
    ).toBeInTheDocument();
    // Sem formas de pagamento inventadas (#279); o selo de estoque é da
    // tela do produto normal.
    expect(screen.queryByText(/Pix|na entrega/)).not.toBeInTheDocument();
    expect(screen.queryByText('Em Estoque')).not.toBeInTheDocument();
  });

  it('opens a regular product with more photos on the main one, with thumbnails and zoom', async () => {
    const product = {
      ...watch,
      images: [watch.imageUrl ?? '', 'https://cdn.test/relogio-2.jpg'],
    };
    mockCatalogResponse([product]);
    renderDetailsPage(product.id);

    const thumbnails = within(
      await screen.findByRole('list', { name: 'Fotos do produto' }),
    ).getAllByRole('button');

    expect(thumbnails).toHaveLength(2);
    expect(thumbnails[0]).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('img', { name: 'Relógio Simples' }),
    ).toHaveAttribute('src', watch.imageUrl);
    expect(
      screen.getByRole('button', { name: 'Ampliar foto' }),
    ).toBeInTheDocument();
  });

  it('shows the thumbnails when there is more than one photo and switches the photo', async () => {
    const user = userEvent.setup();
    mockCatalogResponse([speakerOnSale]);
    renderDetailsPage(speaker.id);

    const thumbnails = within(
      await screen.findByRole('list', { name: 'Fotos do produto' }),
    ).getAllByRole('button');

    expect(thumbnails).toHaveLength(3);
    expect(thumbnails[0]).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Foto 2 de 3' }));

    expect(thumbnails[0]).toHaveAttribute('aria-pressed', 'false');
    expect(thumbnails[1]).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens the photo in full screen and closes it on the X or on Esc, back on the zoom button', async () => {
    const user = userEvent.setup();
    mockCatalogResponse([speakerOnSale]);
    renderDetailsPage(speaker.id);

    const zoomButton = await screen.findByRole('button', {
      name: 'Ampliar foto',
    });
    await user.click(zoomButton);

    const viewer = screen.getByRole('dialog', {
      name: 'Foto ampliada de Caixinha de Som BT',
    });
    expect(
      within(viewer).getByRole('img', { name: 'Caixinha de Som BT' }),
    ).toHaveAttribute('src', speaker.imageUrl);

    await user.click(within(viewer).getByRole('button', { name: 'Fechar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(zoomButton).toHaveFocus();

    await user.click(zoomButton);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(zoomButton).toHaveFocus();
  });

  it.each([
    ['a regular product', ring],
    ['a product on sale', chargerOnSale],
  ])(
    'hides the description, highlights and thumbnails of %s that has none',
    async (_, product) => {
      mockCatalogResponse([product]);

      renderDetailsPage(product.id);

      expect(
        await screen.findByRole('heading', { level: 1, name: product.name }),
      ).toBeInTheDocument();
      // Sem descrição, a caixa dela não aparece vazia.
      expect(
        screen
          .getAllByRole('paragraph')
          .filter((paragraph) => !paragraph.textContent?.trim()),
      ).toEqual([]);
      expect(
        screen.queryByRole('list', { name: 'Destaques do produto' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('list', { name: 'Fotos do produto' }),
      ).not.toBeInTheDocument();
    },
  );

  it('adds the product to the same cart as the showcase and links to the cart', async () => {
    const user = userEvent.setup();
    mockCatalogResponse([watch]);
    const router = renderDetailsPage(watch.id);

    await user.click(
      await screen.findByRole('button', { name: 'Adicionar ao carrinho' }),
    );

    expect(loadCartItems()).toEqual([{ productId: watch.id, quantity: 1 }]);
    expect(
      screen.getByText('Relógio Simples adicionado ao carrinho'),
    ).toHaveAttribute('role', 'status');
    // O foco fica no mesmo botão, que agora tira o produto.
    expect(
      screen.getByRole('button', { name: 'Remover do carrinho' }),
    ).toHaveFocus();
    // "Falar sobre este produto" continua lá.
    expect(
      screen.getByRole('button', { name: 'Falar sobre este produto' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Ver carrinho' }));

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.cart);
  });

  it('removes the product from the cart when it is already there', async () => {
    const user = userEvent.setup();
    saveCartItems([{ productId: watch.id, quantity: 2 }]);
    mockCatalogResponse([watch]);
    renderDetailsPage(watch.id);

    await user.click(
      await screen.findByRole('button', { name: 'Remover do carrinho' }),
    );

    expect(loadCartItems()).toEqual([]);
    expect(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Ver carrinho' }),
    ).not.toBeInTheDocument();
  });

  it('shows "Produto não encontrado" with a way back for an unknown product', async () => {
    const user = userEvent.setup();
    mockCatalogResponse([watch]);
    const router = renderDetailsPage('9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d');

    expect(
      await screen.findByRole('heading', { name: 'Produto não encontrado' }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('link', { name: 'Voltar para a vitrine' }),
    );

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
  });

  it('shows an error with a retry button when the backend cannot be reached', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify([watch])));

    renderDetailsPage(watch.id);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o produto',
    );

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Relógio Simples' }),
    ).toBeInTheDocument();
  });

  // Antes, os produtos com o nome dos exemplos do Figma herdavam promoção,
  // destaques, galeria e esgotado de mentira (#281).
  it.each([['Caixinha de Som BT'], ['Carregador Rápido'], ['Casaco de Lã']])(
    'invents no promotion, highlights, gallery or sold-out status for "%s"',
    async (name) => {
      const product = { ...watch, name };
      mockCatalogResponse([product]);

      renderDetailsPage(product.id);

      expect(
        await screen.findByRole('heading', { level: 1, name }),
      ).toBeInTheDocument();
      expect(screen.queryByText('Oferta Ativa')).not.toBeInTheDocument();
      expect(screen.queryByText('Promoção')).not.toBeInTheDocument();
      expect(screen.queryByText('Status: Esgotado')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('list', { name: 'Destaques do produto' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('list', { name: 'Fotos do produto' }),
      ).not.toBeInTheDocument();
    },
  );

  it('shows the out-of-stock page for a sold-out product', async () => {
    // Simula o estoque que o backend ainda não manda.
    const coat: CatalogProduct = {
      isAvailable: true,
      id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
      code: 'Y5ZQC',
      name: 'Casaco de Lã',
      category: 'Vestuário',
      collection: null,
      highlights: [],
      pixPrice: 8990,
      basePrice: 9889,
      description: 'Casaco de lã batida, forrado.',
      imageUrl: 'https://cdn.test/casaco.jpg',
      images: [],
    };
    mockProductExtras({
      [coat.id]: { stockStatus: 'out_of_stock', stockQuantity: 0 },
    });
    mockCatalogResponse([watch, coat]);

    renderDetailsPage(coat.id);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Casaco de Lã' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Status: Esgotado')).toBeInTheDocument();
    expect(screen.getByText('Item Fora de Estoque')).toBeInTheDocument();
    expect(screen.getByText('(Valor de referência)')).toBeInTheDocument();
    expect(
      screen.queryByText('Casaco de lã batida, forrado.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Falar sobre este produto/ }),
    ).not.toBeInTheDocument();
    // Produto esgotado não vai para o carrinho.
    expect(
      screen.queryByRole('button', { name: /carrinho/ }),
    ).not.toBeInTheDocument();
  });
});
