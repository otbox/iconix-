import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryRouter,
  type InitialEntry,
  RouterProvider,
} from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_PATHS } from '../../../../routePaths.js';
import { mockBackend } from '../../../../test/mockBackend.js';
import { mockProductExtras } from '../../../../test/mockProductExtras.js';
import { createShowcaseReturnState } from '../../showcaseReturn.js';
import type { CatalogProduct } from '../../types.js';
import { OutOfStockDetails } from './OutOfStockDetails.js';

vi.mock('../../placeholders/productExtras.js', { spy: true });

// O backend ainda não manda o estoque: o beforeEach simula o "Casaco de Lã"
// esgotado e o "Suéter Tricô Grafite" com as últimas 2 unidades. A coleção
// já vem no produto.
const coat: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000001',
  code: 'LJ-4491',
  name: 'Casaco de Lã',
  category: 'Vestuário',
  collection: 'Vestuário Unissex',
  highlights: [],
  pixPrice: 8990,
  basePrice: 9889,
  description: 'Casaco de lã batida, forrado.',
  imageUrl: 'https://cdn.test/casaco.jpg',
  images: [],
};

function createProduct(
  id: string,
  name: string,
  category = 'Vestuário',
): CatalogProduct {
  return {
    isAvailable: true,
    id: `00000000-0000-4000-8000-00000000000${id}`,
    code: 'Y5ZQC',
    name,
    category,
    collection: null,
    highlights: [],
    pixPrice: 10900,
    basePrice: 11990,
    description: null,
    imageUrl: null,
    images: [],
  };
}

const cardigan = createProduct('2', 'Cardigan Suave');
const sweater = createProduct('3', 'Suéter Tricô Grafite');
const scarf = createProduct('4', 'Cachecol Listrado');
const watch = createProduct('5', 'Relógio Simples', 'Outros');

const coatPath = `/produtos/${coat.id}`;

beforeEach(() => {
  // Dados da loja (local do estoque) de GET /api/v1/store.
  mockBackend();
  mockProductExtras({
    [coat.id]: {
      stockStatus: 'out_of_stock',
      stockQuantity: 0,
    },
    [sweater.id]: { stockStatus: 'low_stock', stockQuantity: 2 },
  });
});

function renderOutOfStockDetails({
  product = coat,
  catalogProducts = [coat, watch, cardigan, sweater, scarf],
  initialEntries = [coatPath],
}: {
  product?: CatalogProduct;
  catalogProducts?: CatalogProduct[];
  initialEntries?: InitialEntry[];
} = {}) {
  const router = createMemoryRouter(
    [
      { path: ROUTE_PATHS.home, element: <p>Vitrine</p> },
      {
        path: ROUTE_PATHS.productDetails,
        element: (
          <OutOfStockDetails
            product={product}
            catalogProducts={catalogProducts}
          />
        ),
      },
    ],
    { initialEntries, initialIndex: initialEntries.length - 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('OutOfStockDetails', () => {
  it('shows only the category when the product has no collection', () => {
    renderOutOfStockDetails({ product: { ...coat, collection: null } });

    expect(
      screen.getByText('Vestuário', { selector: 'p' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Vestuário •/)).not.toBeInTheDocument();
  });

  it('shows the sold-out status, the photo with "Item Fora de Estoque" and the reference price', async () => {
    renderOutOfStockDetails();

    expect(
      await screen.findByText('Loja ES • Estoque Central'),
    ).toBeInTheDocument();
    expect(screen.getByText('Status: Esgotado')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Casaco de Lã' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Item Fora de Estoque')).toBeInTheDocument();
    expect(
      screen.getByText('Vestuário • Vestuário Unissex'),
    ).toBeInTheDocument();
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

  // O sistema não avisa o cliente quando o produto chega, então a página não
  // oferece o "Avise-me quando chegar".
  it('offers no restock alert, since the store does not notify customers', () => {
    renderOutOfStockDetails();

    expect(
      screen.queryByRole('region', { name: 'Avise-me quando chegar' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'WhatsApp ou e-mail' }),
    ).not.toBeInTheDocument();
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
