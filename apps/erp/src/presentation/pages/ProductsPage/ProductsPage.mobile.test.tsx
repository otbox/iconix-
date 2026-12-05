import { MemoryRouter } from 'react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { PHONE_MEDIA_QUERY } from '../../hooks/useMediaQuery.js';
import { ProductsPage } from './ProductsPage.js';

function makeProduct(
  overrides: Partial<Product> & Pick<Product, 'id' | 'name'>,
): Product {
  return {
    category: 'Alimentos',
    subcategoryId: null,
    subcategory: null,
    basePrice: 2190,
    pixDiscountPercent: 9.13,
    pixDiscountAmount: 200,
    pixPrice: 1990,
    costPrice: 1000,
    minStock: 0,
    description: null,
    imageUrl: '',
    code: 'K7P2Q',
    barcode: null,
    imageKey: '',
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
    ...overrides,
  };
}

const cafe = makeProduct({
  id: 'cafe-id',
  name: 'Café Especial',
  description: 'Torra média, 500 g',
});
const cha = makeProduct({
  id: 'cha-id',
  name: 'Chá Mate',
  category: 'Bebidas',
  basePrice: 142990,
  pixDiscountPercent: 9.09,
  pixDiscountAmount: 13000,
  pixPrice: 129990,
  isActiveInCatalog: false,
});

// Backend falso, como o da exclusão: o GET devolve o que sobrou e o DELETE
// apaga de vez. A rota de categorias ainda não existe no backend (404), como
// hoje; o formulário da edição usa a lista provisória.
function mockBackend() {
  let stored = [cafe, cha];

  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      if (String(input).endsWith('/api/v1/categories')) {
        return Response.json({ message: 'Not Found' }, { status: 404 });
      }
      if (init?.method !== 'DELETE') return Response.json(stored);
      const id = String(input).split('/').pop();
      stored = stored.filter((product) => product.id !== id);
      return new Response(null, { status: 204 });
    });
}

// O jsdom não tem matchMedia; aqui ele responde como um celular.
function mockPhoneScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === PHONE_MEDIA_QUERY,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

async function renderOnPhone() {
  mockPhoneScreen();
  const fetchSpy = mockBackend();
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <ProductsPage />
    </MemoryRouter>,
  );
  const list = await screen.findByRole('list', { name: 'Produtos' });
  return { user, list, fetchSpy };
}

function getCard(list: HTMLElement, productName: string) {
  return within(list)
    .getByRole('heading', { name: productName })
    .closest('li')!;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ProductsPage — listagem no celular', () => {
  it('shows each product as a card with name, category, price and catalog status instead of the table', async () => {
    const { list } = await renderOnPhone();

    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    const cafeCard = getCard(list, 'Café Especial');
    expect(cafeCard).toHaveTextContent('Alimentos');
    expect(cafeCard).toHaveTextContent('R$ 19,90');
    expect(cafeCard).toHaveTextContent('No catálogo');

    const chaCard = getCard(list, 'Chá Mate');
    expect(chaCard).toHaveTextContent('Bebidas');
    expect(chaCard).toHaveTextContent('R$ 1.299,90');
    expect(chaCard).toHaveTextContent('Fora do catálogo');
  });

  it('has edit and delete buttons on each card, named after the product', async () => {
    const { list } = await renderOnPhone();
    const cafeCard = getCard(list, 'Café Especial');

    expect(
      within(cafeCard).getByRole('button', { name: 'Editar Café Especial' }),
    ).toBeInTheDocument();
    expect(
      within(cafeCard).getByRole('button', { name: 'Excluir Café Especial' }),
    ).toBeInTheDocument();
  });

  it('edits from the card like the table row: the form opens with the product and the focus comes back to the card', async () => {
    const { user, list } = await renderOnPhone();
    const editButton = within(getCard(list, 'Café Especial')).getByRole(
      'button',
      { name: 'Editar Café Especial' },
    );

    await user.click(editButton);

    const form = await screen.findByRole('dialog', { name: 'Editar produto' });
    expect(within(form).getByRole('textbox', { name: /^Nome/ })).toHaveValue(
      'Café Especial',
    );

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(editButton).toHaveFocus();
  });

  it('deletes from the card like the table row: confirmation, then the card leaves the list', async () => {
    const { user, list, fetchSpy } = await renderOnPhone();

    await user.click(
      within(getCard(list, 'Café Especial')).getByRole('button', {
        name: 'Excluir Café Especial',
      }),
    );
    const dialog = screen.getByRole('alertdialog', {
      name: 'Excluir “Café Especial”?',
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Excluir produto' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Produto excluído',
    );
    expect(fetchSpy).toHaveBeenCalledWith(
      `${BACKEND_BASE_PATH}/api/v1/products/cafe-id`,
      { method: 'DELETE' },
    );
    const updatedList = await screen.findByRole('list', { name: 'Produtos' });
    await waitFor(() =>
      expect(within(updatedList).getAllByRole('listitem')).toHaveLength(1),
    );
    expect(
      within(updatedList).queryByRole('heading', { name: 'Café Especial' }),
    ).not.toBeInTheDocument();
  });

  it('returns the focus to the card delete button when the confirmation is cancelled', async () => {
    const { user, list } = await renderOnPhone();
    const deleteButton = within(getCard(list, 'Chá Mate')).getByRole('button', {
      name: 'Excluir Chá Mate',
    });

    await user.click(deleteButton);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(deleteButton).toHaveFocus();
  });

  it('names the search and the filters for screen readers', async () => {
    const { user, list } = await renderOnPhone();
    const categoryFilter = screen.getByRole('combobox', {
      name: 'Filtrar por categoria',
    });

    await user.selectOptions(categoryFilter, 'Bebidas');

    // Depois de escolher, o leitor de tela ainda diz qual filtro é.
    expect(categoryFilter).toHaveValue('Bebidas');
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(
      screen.getByRole('combobox', { name: 'Filtrar por status' }),
    ).toHaveValue('');
    expect(
      screen.getByRole('textbox', { name: 'Buscar produtos' }),
    ).toBeInTheDocument();
  });

  it('keeps the empty search message when no card matches', async () => {
    const { user } = await renderOnPhone();

    await user.type(screen.getByRole('textbox'), 'detergente');

    expect(
      screen.getByText('Nenhum produto encontrado para os filtros aplicados.'),
    ).toBeVisible();
    expect(
      screen.queryByRole('list', { name: 'Produtos' }),
    ).not.toBeInTheDocument();
  });

  it('keeps the table on the computer', async () => {
    mockBackend();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(await screen.findByText('Café Especial')).toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: 'Produtos' }),
    ).not.toBeInTheDocument();
  });
});

describe('ProductsPage — busca', () => {
  it.each([
    ['the category', 'bebidas', 'Chá Mate'],
    ['the description', 'torra', 'Café Especial'],
    ['the name, ignoring accents and case', 'CAFE', 'Café Especial'],
  ])('finds products by %s', async (_, search, expectedName) => {
    const { user } = await renderOnPhone();

    await user.type(screen.getByRole('textbox'), search);

    const list = screen.getByRole('list', { name: 'Produtos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(
      within(list).getByRole('heading', { name: expectedName }),
    ).toBeInTheDocument();
  });
});
