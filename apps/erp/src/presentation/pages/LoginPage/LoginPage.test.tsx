import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAccessToken } from '../../../infrastructure/api/backendApi.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { routes } from '../../../routes.js';

const SERGIO = { name: 'Sergio', role: 'Administrador' };

type LoginAnswer = () => Response | Promise<Response>;

// Backend sem sessão aberta; o login responde como o teste pedir.
function mockBackend(answerLogin: LoginAnswer, { loggedIn = false } = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith('/api/v1/auth/refresh')) {
      return loggedIn
        ? Response.json({ accessToken: 'at-1', user: SERGIO })
        : Response.json({ message: 'Sessão expirada.' }, { status: 401 });
    }
    if (url.endsWith('/api/v1/auth/login')) return answerLogin();
    if (url.endsWith('/api/v1/products')) return Response.json([]);
    return Response.json({ message: 'Not Found' }, { status: 404 });
  });
}

function loginCalls(fetchSpy: ReturnType<typeof mockBackend>) {
  return fetchSpy.mock.calls.filter(([url]) =>
    String(url).endsWith('/api/v1/auth/login'),
  );
}

async function renderLogin() {
  const router = createMemoryRouter(routes, {
    initialEntries: [ROUTE_PATHS.login],
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole('heading', { level: 1, name: 'Entrar' });
  return { router, user: userEvent.setup() };
}

beforeEach(() => {
  clearAccessToken();
});

describe('tela de login', () => {
  it('pede e-mail e senha antes de enviar, com o foco no que falta', async () => {
    const fetchSpy = mockBackend(() => Response.json({}));
    const { user } = await renderLogin();

    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Informe o e-mail e a senha.',
    );
    expect(screen.getByLabelText('E-mail')).toHaveFocus();
    expect(screen.getByLabelText('E-mail')).toHaveAttribute(
      'aria-invalid',
      'true',
    );

    await user.type(screen.getByLabelText('E-mail'), 'sergio@lojaes.com.br');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByLabelText('Senha')).toHaveFocus();
    expect(loginCalls(fetchSpy)).toHaveLength(0);
  });

  it('com a senha errada avisa e deixa tentar de novo', async () => {
    mockBackend(() =>
      Response.json(
        { statusCode: 401, message: 'E-mail ou senha incorretos.' },
        { status: 401 },
      ),
    );
    const { router, user } = await renderLogin();

    await user.type(screen.getByLabelText('E-mail'), 'sergio@lojaes.com.br');
    await user.type(screen.getByLabelText('Senha'), 'errada');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'E-mail ou senha incorretos.',
    );
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.login);
  });

  it('desabilita o botão enquanto entra e, depois, abre Produtos & Preços', async () => {
    let finishLogin: (response: Response) => void = () => {};
    const fetchSpy = mockBackend(
      () =>
        new Promise<Response>((resolve) => {
          finishLogin = resolve;
        }),
    );
    const { router, user } = await renderLogin();

    await user.type(screen.getByLabelText('E-mail'), ' sergio@lojaes.com.br ');
    await user.type(screen.getByLabelText('Senha'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByRole('button', { name: 'Entrando…' })).toBeDisabled();
    const [, init] = loginCalls(fetchSpy)[0];
    expect(JSON.parse(String(init?.body))).toEqual({
      email: 'sergio@lojaes.com.br',
      password: 'abc',
    });

    finishLogin(Response.json({ accessToken: 'at-2', user: SERGIO }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(ROUTE_PATHS.products),
    );
    expect(await screen.findByText('Sergio')).toBeInTheDocument();
  });

  it('com o backend fora do ar ao entrar, avisa a falha de conexão', async () => {
    mockBackend(() => Promise.reject(new TypeError('Failed to fetch')));
    const { user } = await renderLogin();

    await user.type(screen.getByLabelText('E-mail'), 'sergio@lojaes.com.br');
    await user.type(screen.getByLabelText('Senha'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar ao servidor',
    );
  });

  it('com a sessão já aberta, /login vai direto para Produtos & Preços', async () => {
    mockBackend(() => Response.json({}), { loggedIn: true });
    const router = createMemoryRouter(routes, {
      initialEntries: [ROUTE_PATHS.login],
    });
    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(ROUTE_PATHS.products),
    );
    expect(
      screen.queryByRole('heading', { level: 1, name: 'Entrar' }),
    ).not.toBeInTheDocument();
  });
});
