import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { AppLayout } from './AppLayout.js';

// A moldura busca operador, lojas e caixa; sem essas rotas no backend (404),
// ela usa os valores provisórios.
beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({ message: 'Not Found' }, { status: 404 }),
  );
});

// Páginas de mentira: o teste é do menu, não do conteúdo de cada rota.
function renderLayout() {
  const router = createMemoryRouter(
    [
      {
        path: ROUTE_PATHS.home,
        element: <AppLayout />,
        children: [
          { index: true, element: <h1>Início</h1> },
          { path: ROUTE_PATHS.products, element: <h1>Produtos</h1> },
          { path: ROUTE_PATHS.stock, element: <h1>Estoque</h1> },
        ],
      },
    ],
    { initialEntries: [ROUTE_PATHS.home] },
  );
  render(<RouterProvider router={router} />);
  return { user: userEvent.setup() };
}

function getMenuButton() {
  return screen.getByRole('button', { name: 'Abrir menu' });
}

// O conteúdo (Navbar + página) fica inerte enquanto a gaveta está aberta.
function getContent() {
  return screen.getByRole('main').parentElement!;
}

describe('AppLayout — menu lateral no celular', () => {
  it('abre a gaveta pelo botão do topo e leva o foco para dentro dela', async () => {
    const { user } = renderLayout();
    const menuButton = getMenuButton();
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton).toHaveAttribute('aria-controls', 'app-sidebar');

    await user.click(menuButton);

    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Fechar menu' })).toHaveFocus();
    expect(getContent()).toHaveAttribute('inert');
  });

  it('fecha ao escolher uma página e devolve o foco ao botão de menu', async () => {
    const { user } = renderLayout();
    await user.click(getMenuButton());

    await user.click(screen.getByRole('link', { name: /Gestão & Estoque/ }));

    expect(
      screen.getByRole('heading', { name: 'Estoque' }),
    ).toBeInTheDocument();
    expect(getMenuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(getMenuButton()).toHaveFocus();
    expect(getContent()).not.toHaveAttribute('inert');
  });

  it('fecha com Esc e pelo botão de fechar', async () => {
    const { user } = renderLayout();

    await user.click(getMenuButton());
    await user.keyboard('{Escape}');
    expect(getMenuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(getMenuButton()).toHaveFocus();

    await user.click(getMenuButton());
    await user.click(screen.getByRole('button', { name: 'Fechar menu' }));
    expect(getMenuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(getMenuButton()).toHaveFocus();
  });
});
