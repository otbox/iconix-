import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAccessToken } from '../../../infrastructure/api/backendApi.js';
import { REMOVED_CASHIER_PATHS, ROUTE_PATHS } from '../../../routePaths.js';
import { routes } from '../../../routes.js';

const SERGIO = { name: 'Sergio', role: 'Administrador' };

// Backend de hoje: o cookie de refresh retoma a sessão do Sergio ao abrir o
// ERP (ou não, com loggedIn: false), e a listagem de produtos existe (vazia
// aqui). O resto ainda não existe (404).
function mockBackend({ loggedIn = true } = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith('/api/v1/auth/refresh')) {
      return loggedIn
        ? Response.json({ accessToken: 'at-1', user: SERGIO })
        : Response.json({ message: 'Sessão expirada.' }, { status: 401 });
    }
    if (url.endsWith('/api/v1/auth/login')) {
      return Response.json({ accessToken: 'at-2', user: SERGIO });
    }
    if (url.endsWith('/api/v1/auth/logout')) {
      return new Response(null, { status: 204 });
    }
    if (url.endsWith('/api/v1/products')) return Response.json([]);
    return Response.json({ message: 'Not Found' }, { status: 404 });
  });
}

// Página da moldura que não carrega nada nem tem busca: a de endereço
// inexistente.
const PAGE_WITHOUT_SEARCH = '/pagina-que-nao-existe';

// As rotas de verdade do ERP, com a sessão, a moldura e as páginas.
function startApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return { router, user: userEvent.setup() };
}

// Com a sessão retomada, espera a moldura aparecer.
async function renderApp(path: string) {
  const app = startApp(path);
  await screen.findByRole('complementary', { name: 'Menu' });
  return app;
}

function getMenu() {
  return screen.getByRole('complementary', { name: 'Menu' });
}

function getTopBar() {
  return screen.getByRole('banner');
}

beforeEach(() => {
  localStorage.clear();
  clearAccessToken();
  mockBackend();
});

describe('menu lateral', () => {
  it('mostra só as telas de gestão, com a página atual marcada', async () => {
    await renderApp(ROUTE_PATHS.products);

    const links = within(getMenu()).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Início',
      'Produtos & Preços',
      'Gestão & Estoque',
      'Histórico de Vendas',
      'Fiado',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/produtos',
      '/estoque',
      '/historico-de-vendas',
      '/fiado',
    ]);
    expect(
      within(getMenu()).getByRole('link', { name: 'Produtos & Preços' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(getMenu()).getByRole('link', { name: 'Gestão & Estoque' }),
    ).not.toHaveAttribute('aria-current');
    // O Início é "/", mas só fica marcado nele mesmo.
    expect(
      within(getMenu()).getByRole('link', { name: 'Início' }),
    ).not.toHaveAttribute('aria-current');
  });

  it('mostra a marca de gestão, sem o terminal e os atalhos do caixa', async () => {
    await renderApp(PAGE_WITHOUT_SEARCH);
    const menu = getMenu();

    expect(within(menu).getByText('Loja ES')).toBeInTheDocument();
    expect(within(menu).getByText('Gestão da loja')).toBeInTheDocument();
    expect(menu).not.toHaveTextContent(
      /caixa|terminal|turno|online|sangria|finalizar venda/i,
    );
    expect(
      within(menu).queryByRole('region', { name: 'Atalhos rápidos' }),
    ).not.toBeInTheDocument();
  });

  it('na gaveta do celular mostra os itens e segura os atalhos da página', async () => {
    const { router, user } = await renderApp(PAGE_WITHOUT_SEARCH);

    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    expect(within(getMenu()).getAllByRole('link')).toHaveLength(5);

    await user.keyboard('{F2}');
    expect(router.state.location.pathname).toBe(PAGE_WITHOUT_SEARCH);
  });
});

describe('página inicial e links antigos', () => {
  it('a página inicial é o Início, o painel de vendas, marcado no menu', async () => {
    const { router } = startApp(ROUTE_PATHS.home);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Início' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.home);
    expect(
      within(getMenu()).getByRole('link', { name: 'Início' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it.each(REMOVED_CASHIER_PATHS)(
    'o link antigo %s, de uma tela de caixa, abre Produtos & Preços',
    async (path) => {
      const { router } = startApp(path);

      await waitFor(() =>
        expect(router.state.location.pathname).toBe(ROUTE_PATHS.products),
      );
      expect(
        await screen.findByRole('textbox', { name: 'Buscar produtos' }),
      ).toBeInTheDocument();
    },
  );
});

describe('topo', () => {
  it('mostra o "F2 Catálogo" e o usuário do ERP, sem menu de lojas nem nada do caixa', async () => {
    await renderApp(PAGE_WITHOUT_SEARCH);
    const topBar = getTopBar();

    expect(
      within(topBar).getByRole('button', { name: 'F2 Catálogo' }),
    ).toHaveAttribute('aria-keyshortcuts', 'F2');
    expect(within(topBar).getByText('Sergio')).toBeInTheDocument();
    expect(within(topBar).getByText('Administrador')).toBeInTheDocument();
    expect(topBar).not.toHaveTextContent(/loja/i);
    expect(
      within(topBar).queryByRole('button', { name: /loja/i }),
    ).not.toBeInTheDocument();
    expect(topBar).not.toHaveTextContent(
      /pagamento|pendente|sincronizado|operador|matrícula|caixa/i,
    );
    expect(within(topBar).queryByText('F4')).not.toBeInTheDocument();
    expect(localStorage.getItem('iconix.erp.lojaSelecionada')).toBeNull();
  });

  it('F2 numa página sem busca abre Produtos & Preços com o foco na busca', async () => {
    const { router, user } = await renderApp(PAGE_WITHOUT_SEARCH);

    await user.keyboard('{F2}');

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(ROUTE_PATHS.products),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('textbox', { name: 'Buscar produtos' }),
      ).toHaveFocus(),
    );
  });

  it('o chip "F2 Catálogo" leva o foco à busca da página atual', async () => {
    const { router, user } = await renderApp(ROUTE_PATHS.products);
    const search = screen.getByRole('textbox', { name: 'Buscar produtos' });

    await user.click(screen.getByRole('button', { name: 'F2 Catálogo' }));

    expect(search).toHaveFocus();
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.products);
  });
});

describe('login e sessão', () => {
  it('sem sessão, a página pedida abre o login e volta para ela depois de entrar', async () => {
    mockBackend({ loggedIn: false });
    const { router, user } = startApp(PAGE_WITHOUT_SEARCH);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Entrar' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.login);
    expect(
      screen.queryByRole('complementary', { name: 'Menu' }),
    ).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('E-mail'), 'sergio@lojaes.com.br');
    await user.type(screen.getByLabelText('Senha'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByRole('heading', { name: 'Página não encontrada' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(PAGE_WITHOUT_SEARCH);
    expect(within(getTopBar()).getByText('Sergio')).toBeInTheDocument();
  });

  it('o menu da conta tem "Sair", que encerra a sessão e mostra o login', async () => {
    const fetchSpy = mockBackend();
    const { router, user } = await renderApp(PAGE_WITHOUT_SEARCH);

    await user.click(
      within(getTopBar()).getByRole('button', { name: /Sergio/ }),
    );
    const menu = screen.getByRole('menu', { name: 'Conta' });
    await user.click(within(menu).getByRole('menuitem', { name: 'Sair' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Entrar' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.login);
    const logoutCall = fetchSpy.mock.calls.find(([url]) =>
      String(url).endsWith('/api/v1/auth/logout'),
    );
    expect(logoutCall?.[1]?.method).toBe('POST');
  });

  it('o menu da conta abre e fecha só com o teclado', async () => {
    const { user } = await renderApp(PAGE_WITHOUT_SEARCH);
    const accountButton = within(getTopBar()).getByRole('button', {
      name: /Sergio/,
    });

    accountButton.focus();
    await user.keyboard('{Enter}');
    expect(
      within(screen.getByRole('menu', { name: 'Conta' })).getByRole(
        'menuitem',
        { name: 'Sair' },
      ),
    ).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(accountButton).toHaveFocus();
  });

  it('com o backend fora do ar, mostra o login com o aviso de conexão', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );
    startApp(PAGE_WITHOUT_SEARCH);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar ao servidor',
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Entrar' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Sergio')).not.toBeInTheDocument();
  });
});
