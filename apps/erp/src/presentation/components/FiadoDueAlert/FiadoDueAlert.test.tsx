import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../../application/session/AuthProvider.js';
import { clearAccessToken } from '../../../infrastructure/api/backendApi.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { AppLayout } from '../../layouts/AppLayout/AppLayout.js';
import {
  createFiadoBackend,
  makeFiado,
} from '../../pages/FiadoPage/fiadoTestBackend.js';

// Sessão retomada pelo cookie de refresh; os fiados vêm do backend falso.
function withSession(backend: ReturnType<typeof createFiadoBackend>) {
  const fiadoFetch = backend.fetchSpy.getMockImplementation()!;
  backend.fetchSpy.mockImplementation(async (input, init) =>
    String(input).endsWith('/api/v1/auth/refresh')
      ? Response.json({
          accessToken: 'at-1',
          user: { name: 'Sergio', role: 'Administrador' },
        })
      : fiadoFetch(input, init),
  );
}

beforeEach(() => {
  clearAccessToken();
});

// Abre o ERP na tela inicial (Produtos & Preços), com páginas de mentira.
async function openErp(initialPath: string = ROUTE_PATHS.products) {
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
              { path: ROUTE_PATHS.products, element: <h1>Produtos</h1> },
              { path: ROUTE_PATHS.fiado, element: <h1>Fiado</h1> },
            ],
          },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText('Sergio');
  return { router, user: userEvent.setup() };
}

describe('destaque do fiado ao abrir o ERP', () => {
  it('mostra os que vencem hoje e os atrasados, com o link para a lista', async () => {
    const backend = createFiadoBackend([
      makeFiado({ id: 'a', amount: 1000, dueDate: '2026-11-18' }),
      makeFiado({ id: 'b', amount: 2500, dueDate: '2026-11-18' }),
      makeFiado({ id: 'c', amount: 700, dueDate: '2026-11-01' }),
      makeFiado({ id: 'd', amount: 9900, dueDate: '2026-12-01' }),
    ]);
    withSession(backend);
    const { router, user } = await openErp();

    const alert = await screen.findByRole('complementary', {
      name: 'Fiados para cobrar',
    });
    expect(alert).toHaveTextContent('2 vencem hoje (R$ 35,00)');
    expect(alert).toHaveTextContent('1 atrasado (R$ 7,00)');

    await user.click(screen.getByRole('link', { name: 'Ver fiados' }));
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.fiado);
    // Na própria tela Fiado o destaque sai.
    expect(
      screen.queryByRole('complementary', { name: 'Fiados para cobrar' }),
    ).toBeNull();
  });

  it('não aparece quando nada vence hoje nem está atrasado', async () => {
    const backend = createFiadoBackend([
      makeFiado({ id: 'd', dueDate: '2026-12-01' }),
    ]);
    withSession(backend);
    await openErp();

    await vi.waitFor(() =>
      expect(
        backend.fetchSpy.mock.calls.some(([input]) =>
          String(input).includes('/api/v1/fiados'),
        ),
      ).toBe(true),
    );
    expect(
      screen.queryByRole('complementary', { name: 'Fiados para cobrar' }),
    ).toBeNull();
  });

  it('com o backend fora, a tela abre sem o destaque', async () => {
    const backend = createFiadoBackend([], { failWith: 500 });
    withSession(backend);
    await openErp();

    expect(screen.getByRole('heading', { name: 'Produtos' })).toBeVisible();
    expect(
      screen.queryByRole('complementary', { name: 'Fiados para cobrar' }),
    ).toBeNull();
  });

  it('fechar o aviso tira o destaque', async () => {
    const backend = createFiadoBackend([
      makeFiado({ id: 'c', dueDate: '2026-11-01' }),
    ]);
    withSession(backend);
    const { user } = await openErp();

    await user.click(
      await screen.findByRole('button', { name: 'Fechar aviso de fiado' }),
    );

    expect(
      screen.queryByRole('complementary', { name: 'Fiados para cobrar' }),
    ).toBeNull();
  });
});
