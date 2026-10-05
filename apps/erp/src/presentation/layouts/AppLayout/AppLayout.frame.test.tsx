import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { routes } from '../../../routes.js';

// Backend de hoje: a listagem de produtos existe (vazia aqui) e as rotas de
// operador, lojas e caixa ainda não (404), então a moldura usa os valores
// provisórios do Figma.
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

describe('menu lateral do Figma', () => {
  it('mostra os 6 itens na ordem do Figma, com a página atual marcada', () => {
    renderApp(ROUTE_PATHS.settings);

    const links = within(getMenu()).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Caixa PDV',
      'Histórico de Vendas',
      'Produtos & Preços',
      'Gestão & Estoque',
      'Fechamento de Caixa',
      'Configurações',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/caixa-pdv',
      '/historico-de-vendas',
      '/produtos',
      '/estoque',
      '/fechamento-de-caixa',
      '/configuracoes',
    ]);
    expect(
      within(getMenu()).getByRole('link', { name: 'Configurações' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(getMenu()).getByRole('link', { name: 'Caixa PDV' }),
    ).not.toHaveAttribute('aria-current');
  });

  it('mostra a marca, o terminal com o caixa e a caixa de atalhos rápidos', async () => {
    renderApp(ROUTE_PATHS.settings);
    const menu = getMenu();

    expect(within(menu).getByText('Loja ES')).toBeInTheDocument();
    expect(within(menu).getByText('Frente de Caixa')).toBeInTheDocument();
    expect(await within(menu).findByText('Terminal #01')).toBeInTheDocument();
    expect(within(menu).getByText('Caixa Aberto')).toBeInTheDocument();
    expect(within(menu).getByText('Turno 01')).toBeInTheDocument();
    expect(within(menu).getByRole('status')).toHaveTextContent('Online');

    const shortcuts = within(menu).getByRole('region', {
      name: 'Atalhos rápidos',
    });
    for (const text of [
      'F2 Buscar Item',
      'F4 Finalizar Venda',
      'F8 Sangria / Suprimento',
      'ESC Cancelar Item',
    ]) {
      expect(within(shortcuts).getByText(text)).toBeInTheDocument();
    }
  });

  it('troca Online por Offline quando a conexão do navegador cai', () => {
    renderApp(ROUTE_PATHS.settings);
    const status = within(getMenu()).getByRole('status');

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(status).toHaveTextContent('Offline');
  });

  it('na gaveta do celular mostra os itens novos e segura os atalhos da página', async () => {
    const { router, user } = renderApp(ROUTE_PATHS.settings);

    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    expect(within(getMenu()).getAllByRole('link')).toHaveLength(6);

    await user.keyboard('{F2}');
    expect(router.state.location.pathname).toBe(ROUTE_PATHS.settings);
  });
});

describe('páginas em construção', () => {
  it('Fechamento de Caixa e Configurações mostram "Em construção", e não uma página em branco', async () => {
    const { user } = renderApp(ROUTE_PATHS.products);

    await user.click(
      within(getMenu()).getByRole('link', { name: 'Fechamento de Caixa' }),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Fechamento de Caixa' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Em construção')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Depende de' }),
    ).toBeInTheDocument();

    await user.click(
      within(getMenu()).getByRole('link', { name: 'Configurações' }),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Em construção')).toBeInTheDocument();
  });

  it('Caixa PDV explica que o caixa fica no app PDV', () => {
    renderApp(ROUTE_PATHS.pointOfSale);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Caixa PDV' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/O caixa funciona no app PDV, no computador do balcão/),
    ).toBeInTheDocument();
  });

  it.each([
    [ROUTE_PATHS.salesHistory, 'Histórico de Vendas'],
    [ROUTE_PATHS.stock, 'Gestão & Estoque'],
  ])('%s mostra "%s" em construção', (path, title) => {
    renderApp(path);

    expect(
      screen.getByRole('heading', { level: 1, name: title }),
    ).toBeInTheDocument();
    expect(screen.getByText('Em construção')).toBeInTheDocument();
  });
});

describe('topo do Figma', () => {
  it('mostra a loja, a venda pendente, os atalhos e o operador', async () => {
    renderApp(ROUTE_PATHS.settings);
    const topBar = getTopBar();

    expect(
      await within(topBar).findByRole('button', {
        name: 'Loja Principal - Centro',
      }),
    ).toBeInTheDocument();
    expect(within(topBar).getByText('1 pendente')).toBeInTheDocument();
    expect(
      within(topBar).getByRole('button', { name: 'F2 Catálogo' }),
    ).toHaveAttribute('aria-keyshortcuts', 'F2');
    expect(within(topBar).getByText('F4')).toBeInTheDocument();
    expect(within(topBar).getByText('Operador Carlos')).toBeInTheDocument();
    expect(within(topBar).getByText('Matrícula: #4409')).toBeInTheDocument();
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
    expect(within(getMenu()).getAllByRole('link')).toHaveLength(6);
    expect(within(getTopBar()).queryByText(/Operador/)).not.toBeInTheDocument();
    expect(within(getMenu()).getByText('Terminal')).toBeInTheDocument();
  });
});
