import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAccessToken } from './infrastructure/api/backendApi.js';
import { getRouterBasename } from './router.js';
import { routes } from './routes.js';

beforeEach(() => {
  clearAccessToken();
  // Sessão retomada pelo cookie de refresh; o resto do backend não importa.
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
    String(input).endsWith('/api/v1/auth/refresh')
      ? Response.json({
          accessToken: 'at-1',
          user: { name: 'Sergio', role: 'Administrador' },
        })
      : Response.json({ items: [], message: 'Not Found' }, { status: 404 }),
  );
});

function renderAt(path: string, basename: string) {
  const router = createMemoryRouter(routes, {
    basename,
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe('getRouterBasename', () => {
  it('tira a barra final do base do Vite', () => {
    expect(getRouterBasename('/erp/')).toBe('/erp');
  });

  it('mantém a raiz (dev) como raiz', () => {
    expect(getRouterBasename('/')).toBe('/');
  });
});

describe('roteador do ERP publicado sob /erp', () => {
  it('leva /erp/ para /erp/produtos, sem cair na 404', async () => {
    const router = renderAt('/erp/', '/erp');
    await screen.findByText('Sergio');
    expect(router.state.location.pathname).toBe('/erp/produtos');
    expect(screen.queryByText(/Página não encontrada/i)).toBeNull();
  });

  it('manda quem não entrou para /erp/login', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      Response.json({ message: 'Unauthorized' }, { status: 401 }),
    );
    const router = renderAt('/erp/estoque', '/erp');
    await screen.findByRole('button', { name: /entrar/i });
    expect(router.state.location.pathname).toBe('/erp/login');
  });

  it('mostra a 404 do ERP numa rota inexistente', async () => {
    renderAt('/erp/configuracoes', '/erp');
    expect(await screen.findByText(/Página não encontrada/i)).toBeTruthy();
  });
});
