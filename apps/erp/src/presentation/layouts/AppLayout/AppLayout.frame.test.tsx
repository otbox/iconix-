import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REMOVED_CASHIER_PATHS, ROUTE_PATHS } from '../../../routePaths.js';
import { routes } from '../../../routes.js';

// Backend de hoje: a listagem de produtos existe (vazia aqui) e as rotas do
// usuário e das lojas ainda não (404), então a moldura usa os valores
// provisórios.
function mockBackend() {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    if (String(input).endsWith('/api/v1/products')) return Response.json([]);
    return Response.json({ message: 'Not Found' }, { status: 404 });
  });
}

// As rotas de verdade do ERP, com a moldura e as páginas.
function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return { router, user: userEvent.setup() };
}

function getMenu() {
  return screen.getByRole('complementary', { name: 'Menu' });
}

function getTopBar() {
  return screen.getByRole('banner');
}

beforeEach(() => {
  localStorage.clear();
  mockBackend();
});

describe('menu lateral', () => {
  it('mostra só as telas de gestão, com a página atual marcada', () => {
    renderApp(ROUTE_PATHS.settings);

    const links = within(getMenu()).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Produtos & Preços',
      'Gestão & Estoque',
      'Configurações',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/produtos',
      '/estoque',
      '/configuracoes',
    ]);
    expect(
      within(getMenu()).getByRole('link', { name: 'Configurações' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(getMenu()).getByRole('link', { name: 'Produtos & Preços' }),
    ).not.toHaveAttribute('aria-current');
  });

  it('mostra a marca de gestão, sem o terminal e os atalhos do caixa', () => {
    renderApp(ROUTE_PATHS.settings);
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
    const { router, user } = renderApp(ROUTE_PATHS.settings);

    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    expect(within(getMenu()).getAllByRole('link')).toHaveLength(3);

    await user.keyboard('{F2}');
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.settings);
  });
});

describe('páginas em construção e links antigos', () => {
  it('Configurações mostra "Em construção", e não uma página em branco', async () => {
    const { user } = renderApp(ROUTE_PATHS.products);

    await user.click(
      within(getMenu()).getByRole('link', { name: 'Configurações' }),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Em construção')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Depende de' }),
    ).toBeInTheDocument();
  });

  it.each(REMOVED_CASHIER_PATHS)(
    'o link antigo %s, de uma tela de caixa, abre Produtos & Preços',
    async (path) => {
      const { router } = renderApp(path);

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
  it('mostra a loja, o "F2 Catálogo" e o usuário do ERP, sem nada do caixa', async () => {
    renderApp(ROUTE_PATHS.settings);
    const topBar = getTopBar();

    expect(
      await within(topBar).findByRole('button', {
        name: 'Loja Principal - Centro',
      }),
    ).toBeInTheDocument();
    expect(
      within(topBar).getByRole('button', { name: 'F2 Catálogo' }),
    ).toHaveAttribute('aria-keyshortcuts', 'F2');
    expect(within(topBar).getByText('Sergio')).toBeInTheDocument();
    expect(within(topBar).getByText('Administrador')).toBeInTheDocument();
    expect(topBar).not.toHaveTextContent(
      /pagamento|pendente|sincronizado|operador|matrícula|caixa/i,
    );
    expect(within(topBar).queryByText('F4')).not.toBeInTheDocument();
  });

  it('troca a loja pelo menu, só com o teclado, e guarda a escolha', async () => {
    const { user } = renderApp(ROUTE_PATHS.settings);
    const chip = await screen.findByRole('button', {
      name: 'Loja Principal - Centro',
    });

    await user.click(chip);
    expect(chip).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: 'Lojas' });
    // O foco entra na loja atual, que é a marcada.
    const current = within(menu).getByRole('menuitemradio', {
      name: 'Loja Principal - Centro',
    });
    expect(current).toHaveFocus();
    expect(current).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('{ArrowDown}');
    expect(
      within(menu).getByRole('menuitemradio', { name: 'Loja Praia do Canto' }),
    ).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(chip).toHaveAccessibleName('Loja Praia do Canto');
    expect(chip).toHaveFocus();
    expect(localStorage.getItem('iconix.erp.lojaSelecionada')).toBe(
      'loja-praia-do-canto',
    );
  });

  it('fecha o menu de lojas com Esc, devolvendo o foco ao chip, e com Tab', async () => {
    localStorage.setItem('iconix.erp.lojaSelecionada', 'loja-vila-velha');
    const { user } = renderApp(ROUTE_PATHS.settings);
    // A escolha guardada volta ao abrir o ERP de novo.
    const chip = await screen.findByRole('button', {
      name: 'Loja Shopping Vila Velha',
    });

    await user.click(chip);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(chip).toHaveFocus();

    // Tab sai do menu e também o fecha.
    await user.click(chip);
    await user.tab();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('F2 numa página sem busca abre Produtos & Preços com o foco na busca', async () => {
    const { router, user } = renderApp(ROUTE_PATHS.settings);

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
    const { router, user } = renderApp(ROUTE_PATHS.products);
    const search = screen.getByRole('textbox', { name: 'Buscar produtos' });

    await user.click(screen.getByRole('button', { name: 'F2 Catálogo' }));

    expect(search).toHaveFocus();
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.products);
  });

  it('sem a sessão (backend fora do ar), a moldura continua sem os dados dela', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );
    renderApp(ROUTE_PATHS.settings);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(within(getMenu()).getAllByRole('link')).toHaveLength(3);
    expect(within(getTopBar()).queryByText('Sergio')).not.toBeInTheDocument();
  });
});
