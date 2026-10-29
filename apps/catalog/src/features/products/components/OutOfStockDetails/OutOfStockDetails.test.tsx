import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryRouter,
  type InitialEntry,
  RouterProvider,
} from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_PATHS } from '../../../../routePaths.js';
import { mockProductExtras } from '../../../../test/mockProductExtras.js';
import { createShowcaseReturnState } from '../../showcaseReturn.js';
import type { CatalogProduct } from '../../types.js';
import { OutOfStockDetails } from './OutOfStockDetails.js';

vi.mock('../../placeholders/productExtras.js', { spy: true });

// O backend ainda não manda estoque nem coleção: o beforeEach simula o
// "Casaco de Lã" esgotado (Vestuário Unissex) e o "Suéter Tricô Grafite" com
// as últimas 2 unidades.
const coat: CatalogProduct = {
  id: '00000000-0000-4000-8000-000000000001',
  code: 'LJ-4491',
  name: 'Casaco de Lã',
  category: 'Vestuário',
  cashPrice: 8990,
  cardPrice: 9889,
  description: 'Casaco de lã batida, forrado.',
  imageUrl: 'https://cdn.test/casaco.jpg',
};

function createProduct(
  id: string,
  name: string,
  category = 'Vestuário',
): CatalogProduct {
  return {
    id: `00000000-0000-4000-8000-00000000000${id}`,
    code: 'Y5ZQC',
    name,
    category,
    cashPrice: 10900,
    cardPrice: 11990,
    description: null,
    imageUrl: null,
  };
}

const cardigan = createProduct('2', 'Cardigan Suave');
const sweater = createProduct('3', 'Suéter Tricô Grafite');
const scarf = createProduct('4', 'Cachecol Listrado');
const watch = createProduct('5', 'Relógio Simples', 'Outros');

const coatPath = `/produtos/${coat.id}`;

beforeEach(() => {
  mockProductExtras({
    [coat.id]: {
      collection: 'Vestuário Unissex',
      stockStatus: 'out_of_stock',
      stockQuantity: 0,
    },
    [sweater.id]: { stockStatus: 'low_stock', stockQuantity: 2 },
  });
});

function renderOutOfStockDetails({
  catalogProducts = [coat, watch, cardigan, sweater, scarf],
  initialEntries = [coatPath],
}: {
  catalogProducts?: CatalogProduct[];
  initialEntries?: InitialEntry[];
} = {}) {
  const router = createMemoryRouter(
    [
      { path: ROUTE_PATHS.home, element: <p>Vitrine</p> },
      {
        path: ROUTE_PATHS.productDetails,
        element: (
          <OutOfStockDetails product={coat} catalogProducts={catalogProducts} />
        ),
      },
    ],
    { initialEntries, initialIndex: initialEntries.length - 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('OutOfStockDetails', () => {
  it('shows the sold-out status, the photo with "Item Fora de Estoque" and the reference price', () => {
    renderOutOfStockDetails();

    expect(screen.getByText('Loja ES • Estoque Central')).toBeInTheDocument();
    expect(screen.getByText('Status: Esgotado')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Casaco de Lã' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Item Fora de Estoque')).toBeInTheDocument();
    expect(screen.getByText('Vestuário Unissex')).toBeInTheDocument();
    expect(screen.getByText('Cód: #LJ-4491')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Casaco de Lã' }),
    ).toBeInTheDocument();
    // Riscado: é só o valor de referência, o produto não está à venda.
    expect(screen.getByText(/R\$\s89,90/).tagName).toBe('S');
    expect(screen.getByText('(Valor de referência)')).toBeInTheDocument();
    expect(
      screen.getByText('Produto indisponível no momento'),
    ).toBeInTheDocument();
    expect(document.title).toBe('Casaco de Lã | Loja ES');
  });

  it('shows neither the description nor "Falar sobre este produto"', () => {
    renderOutOfStockDetails();

    expect(
      screen.queryByText('Casaco de lã batida, forrado.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Falar sobre este produto/ }),
    ).not.toBeInTheDocument();
  });

  it('shows an error on the field and does not open WhatsApp for an invalid contact', async () => {
    const user = userEvent.setup();
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null);
    renderOutOfStockDetails();
    const contactField = screen.getByRole('textbox', {
      name: 'WhatsApp ou e-mail',
    });

    await user.type(contactField, 'maria@exemplo');
    await user.click(
      screen.getByRole('button', { name: 'Enviar no WhatsApp' }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Digite um WhatsApp com DDD ou um e-mail válido.',
    );
    expect(contactField).toHaveAttribute('aria-invalid', 'true');
    expect(contactField).toHaveAccessibleDescription(
      'Digite um WhatsApp com DDD ou um e-mail válido.',
    );
    // O foco volta para o campo, pronto para corrigir.
    expect(contactField).toHaveFocus();
    expect(openWindow).not.toHaveBeenCalled();
  });

  // Não há alerta automático: o cartão diz que o pedido vai pelo WhatsApp
  // da loja (#263).
  it('makes clear that the restock request goes through the store WhatsApp', () => {
    renderOutOfStockDetails();

    const restockAlert = screen.getByRole('region', {
      name: 'Avise-me quando chegar',
    });
    expect(
      within(restockAlert).getByRole('button', { name: 'Enviar no WhatsApp' }),
    ).toHaveAccessibleDescription(
      'Você vai falar com a loja pelo WhatsApp. O aviso não é automático.',
    );
    expect(restockAlert).toHaveTextContent(
      'mande o pedido para a loja: um atendente avisa você.',
    );
  });

  it('opens the store chat with the restock request and the contact', async () => {
    const user = userEvent.setup();
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null);
    renderOutOfStockDetails();

    await user.type(
      screen.getByRole('textbox', { name: 'WhatsApp ou e-mail' }),
      '(11) 98765-4321{Enter}',
    );

    expect(openWindow).toHaveBeenCalledTimes(1);
    const [whatsAppUrl] = openWindow.mock.calls[0] as [string];
    expect(new URL(whatsAppUrl).searchParams.get('text')).toBe(
      'Quero ser avisado quando o Casaco de Lã (Cód: #LJ-4491) voltar ao estoque. Meu contato: (11) 98765-4321',
    );
    // O compartilhar do computador também tem um role="status".
    const restockAlert = screen.getByRole('region', {
      name: 'Avise-me quando chegar',
    });
    expect(within(restockAlert).getByRole('status')).toHaveTextContent(
      'Abrimos o WhatsApp com o seu pedido de aviso. É só tocar em enviar.',
    );
    expect(
      screen.getByRole('link', { name: 'Abrir o WhatsApp' }),
    ).toHaveAttribute('href', whatsAppUrl);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('suggests up to 2 products of the same category that are in stock', () => {
    renderOutOfStockDetails();

    const suggestions = screen.getByRole('region', {
      name: 'Sugestões disponíveis',
    });
    const cards = within(suggestions).getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Cardigan Suave');
    expect(cards[0]).toHaveTextContent('Em estoque');
    expect(cards[1]).toHaveTextContent('Suéter Tricô Grafite');
    expect(cards[1]).toHaveTextContent('Últimas 2 un.');
  });

  it('"Ver todas" opens the showcase filtered by the product category', async () => {
    const user = userEvent.setup();
    const router = renderOutOfStockDetails();

    await user.click(
      screen.getByRole('link', { name: 'Ver todas em Vestuário' }),
    );

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
    expect(router.state.location.search).toBe('?categoria=Vestu%C3%A1rio');
  });

  it('hides the suggestions when the category has no other product in stock', () => {
    renderOutOfStockDetails({ catalogProducts: [coat, watch] });

    expect(
      screen.queryByRole('heading', { name: 'Sugestões disponíveis' }),
    ).not.toBeInTheDocument();
  });

  it('"Voltar para a vitrine" goes back to the showcase with the same filters', async () => {
    const user = userEvent.setup();
    const showcaseSearch = '?categoria=Vestu%C3%A1rio&busca=casaco';
    const router = renderOutOfStockDetails({
      initialEntries: [
        `/${showcaseSearch}`,
        {
          pathname: coatPath,
          state: createShowcaseReturnState(showcaseSearch),
        },
      ],
    });

    await user.click(
      screen.getByRole('link', { name: 'Voltar para a vitrine' }),
    );

    // Volta pelo histórico (o ScrollRestoration devolve a rolagem), sem
    // criar uma entrada nova.
    await waitFor(() => expect(router.state.historyAction).toBe('POP'));
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
    expect(router.state.location.search).toBe(showcaseSearch);
  });
});
