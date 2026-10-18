import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../../application/session/AuthProvider.js';
import { clearAccessToken } from '../../../infrastructure/api/backendApi.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { AppLayout } from './AppLayout.js';

// A moldura mostra o usuário da sessão, retomada pelo cookie de refresh.
beforeEach(() => {
  clearAccessToken();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
    String(input).endsWith('/api/v1/auth/refresh')
      ? Response.json({
          accessToken: 'at-1',
          user: { name: 'Sergio', role: 'Administrador' },
        })
      : Response.json({ message: 'Not Found' }, { status: 404 }),
  );
});

// Páginas de mentira: o teste é do menu, não do conteúdo de cada rota.
async function renderLayout() {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        ),
        children: [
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
      },
    ],
    { initialEntries: [ROUTE_PATHS.home] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText('Sergio');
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
    const { user } = await renderLayout();
    const menuButton = getMenuButton();
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton).toHaveAttribute('aria-controls', 'app-sidebar');

    await user.click(menuButton);

    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Fechar menu' })).toHaveFocus();
    expect(getContent()).toHaveAttribute('inert');
  });

  it('fecha ao escolher uma página e devolve o foco ao botão de menu', async () => {
    const { user } = await renderLayout();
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
    const { user } = await renderLayout();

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
