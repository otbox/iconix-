import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PositionedCategory } from '../../../domain/category/categoryOrder.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import {
  fetchPositionedCategories,
  updateCategoryPosition,
} from '../../../infrastructure/api/categoryApi.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { CategoryOrderPage } from './CategoryOrderPage.js';

vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  fetchPositionedCategories: vi.fn(),
  updateCategoryPosition: vi.fn(),
}));

function category(name: string, position: number | null): PositionedCategory {
  return { id: `id-${name}`, name, position };
}

const A = category('A', null);
const B = category('B', null);
const C = category('C', null);

beforeEach(() => {
  vi.mocked(fetchPositionedCategories).mockReset().mockResolvedValue([A, B, C]);
  vi.mocked(updateCategoryPosition).mockReset().mockResolvedValue();
});

async function renderPage() {
  const user = userEvent.setup();
  const router = createMemoryRouter(
    [
      { path: ROUTE_PATHS.categoryOrder, element: <CategoryOrderPage /> },
      { path: ROUTE_PATHS.products, element: <p>Produtos</p> },
    ],
    { initialEntries: [ROUTE_PATHS.categoryOrder] },
  );
  render(<RouterProvider router={router} />);
  const list = await screen.findByRole('list', {
    name: 'Categorias na ordem do catálogo',
  });
  return { user, router, list };
}

function names(list: HTMLElement) {
  return (
    within(list)
      .getAllByRole('listitem')
      // Tira o número da posição e as setas dos botões.
      .map((item) => item.textContent?.replace(/^\d+|[↑↓]/g, ''))
  );
}

describe('CategoryOrderPage', () => {
  it('lista pela posição e põe as sem posição no fim, em ordem alfabética', async () => {
    vi.mocked(fetchPositionedCategories).mockResolvedValue([
      category('Tênis', null),
      category('Cabos', 1),
      category('Áudio', null),
      category('Bebidas', 0),
    ]);

    const { list } = await renderPage();

    expect(names(list)).toEqual(['Bebidas', 'Cabos', 'Áudio', 'Tênis']);
    // Nada muda até alguém mover: os botões de salvar ficam desligados.
    expect(screen.getByRole('button', { name: 'Salvar ordem' })).toBeDisabled();
  });

  it('A, B, C: sobe C até o topo e salva só a posição que mudou', async () => {
    const { user, list } = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Subir C' }));
    await user.click(screen.getByRole('button', { name: 'Subir C' }));
    expect(names(list)).toEqual(['C', 'A', 'B']);

    await user.click(screen.getByRole('button', { name: 'Salvar ordem' }));

    expect(updateCategoryPosition).toHaveBeenCalledTimes(1);
    expect(updateCategoryPosition).toHaveBeenCalledWith('id-C', 0);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Ordem salva. O catálogo já mostra as categorias nesta ordem.',
    );
    expect(names(list)).toEqual(['C', 'A', 'B']);
    expect(screen.getByRole('button', { name: 'Salvar ordem' })).toBeDisabled();
  });

  it('funciona no teclado: o foco acompanha a categoria movida', async () => {
    const { user, list } = await renderPage();

    screen.getByRole('button', { name: 'Descer A' }).focus();
    await user.keyboard('{Enter}');

    expect(names(list)).toEqual(['B', 'A', 'C']);
    expect(screen.getByRole('button', { name: 'Descer A' })).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(names(list)).toEqual(['B', 'C', 'A']);
    // Na última linha o "Descer" desliga; o foco passa para o "Subir".
    expect(screen.getByRole('button', { name: 'Descer A' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Subir A' })).toHaveFocus();
  });

  it('PATCH falha: mostra o erro e volta à ordem salva', async () => {
    vi.mocked(updateCategoryPosition).mockRejectedValue(
      new BackendRequestError(500, '/api/v1/categories/id-C'),
    );
    const { user, list } = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Subir C' }));
    await user.click(screen.getByRole('button', { name: 'Salvar ordem' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível salvar a nova ordem.',
    );
    expect(names(list)).toEqual(['A', 'B', 'C']);
    expect(screen.getByRole('button', { name: 'Salvar ordem' })).toBeDisabled();
  });

  it('sair sem mudar não envia nenhum PATCH', async () => {
    const { user, router } = await renderPage();

    await user.click(screen.getByRole('link', { name: 'Produtos & Preços' }));

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.products);
    expect(updateCategoryPosition).not.toHaveBeenCalled();
  });

  it('"Desfazer mudanças" volta à ordem salva sem enviar nada', async () => {
    const { user, list } = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Subir B' }));
    await user.click(screen.getByRole('button', { name: 'Desfazer mudanças' }));

    expect(names(list)).toEqual(['A', 'B', 'C']);
    expect(updateCategoryPosition).not.toHaveBeenCalled();
  });

  it('mostra o erro de leitura com "Tentar novamente"', async () => {
    vi.mocked(fetchPositionedCategories)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce([A, B]);
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [{ path: '/', element: <CategoryOrderPage /> }],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as categorias.',
    );
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    const list = await screen.findByRole('list', {
      name: 'Categorias na ordem do catálogo',
    });
    expect(names(list)).toEqual(['A', 'B']);
  });
});
