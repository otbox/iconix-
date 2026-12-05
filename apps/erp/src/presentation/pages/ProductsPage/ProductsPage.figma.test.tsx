import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadCsv } from '../../../infrastructure/browser/downloadCsv.js';
import { PHONE_MEDIA_QUERY } from '../../hooks/useMediaQuery.js';
import { ProductsPage } from './ProductsPage.js';
import { FIGMA_PRODUCTS, mockProductsBackend } from './productsTestBackend.js';

vi.mock('../../../infrastructure/browser/downloadCsv.js', () => ({
  downloadCsv: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  vi.mocked(downloadCsv).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function getRow(name: string) {
  return screen.getByRole('row', { name: new RegExp(name) });
}

// O estoque chega depois da lista: o selo Reposição só aparece com ele.
// Stand-in da tela de Estoque: mostra a situação que veio no state da rota.
function StockProbe() {
  const { state } = useLocation();
  return (
    <p>
      Estoque: situação {(state as { situation?: string } | null)?.situation}
    </p>
  );
}

async function renderPage() {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <ProductsPage />
    </MemoryRouter>,
  );
  await within(await findRow('Pilha AA')).findByText('Reposição');
  return user;
}

async function findRow(name: string) {
  return screen.findByRole('row', { name: new RegExp(name) });
}

function visibleProductNames() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row).queryByRole('checkbox')?.getAttribute('aria-label'),
    )
    .filter(Boolean)
    .map((label) => label!.replace('Selecionar ', ''));
}

describe('Produtos & Preços — colunas do Figma', () => {
  it('Pilha AA com 4 un. e mínimo 20: #EL-012, EAN, pílula vermelha e selo Reposição', async () => {
    mockProductsBackend();
    await renderPage();

    const row = getRow('Pilha AA');
    expect(within(row).getByText('#EL-012')).toBeInTheDocument();
    expect(within(row).getByText('7891033481023')).toBeInTheDocument();
    expect(
      within(row).getByText('PowerMax • Longa Duração'),
    ).toBeInTheDocument();
    // A pílula é vermelha, e a cor não é a única pista.
    expect(within(row).getByText('4 un.')).toHaveTextContent(
      '4 un., abaixo do mínimo de 20',
    );
    expect(within(row).getByText('Reposição')).toBeInTheDocument();
    expect(
      screen.getByText(/produtos cadastrados/).closest('p'),
    ).toHaveTextContent(
      /7 produtos cadastrados.*1 em promoção.*1 com estoque baixo/,
    );
  });

  it('Caixinha em promoção: R$ 119,90 riscado sobre o preço de venda e o desconto calculado', async () => {
    mockProductsBackend();
    await renderPage();

    const row = getRow('Caixinha de Som');
    const originalPrice = within(row).getByText('R$ 119,90');
    expect(originalPrice.closest('s')).not.toBeNull();
    expect(within(row).getByText('99,90')).toBeInTheDocument();
    // De R$ 119,90 por R$ 99,90 são 17% (o Figma escreve -15%).
    expect(within(row).getByText('Promoção -17%')).toBeInTheDocument();
  });

  it('mostra Mais Vendido, Ativo, Inativo, o custo e a categoria real', async () => {
    mockProductsBackend();
    const user = await renderPage();

    expect(
      within(getRow('Café Especial')).getByText('Mais Vendido'),
    ).toBeInTheDocument();
    const trico = getRow('Tricô');
    expect(within(trico).getByText('Ativo')).toBeInTheDocument();
    expect(within(trico).getByText('68,00')).toBeInTheDocument();
    expect(within(trico).getByText('Vestuário')).toBeInTheDocument();
    expect(within(trico).getByText('18 un.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Página 2' }));
    const vela = getRow('Vela');
    expect(within(vela).getByText('Inativo')).toBeInTheDocument();
    // Fora do Figma: o código do backend, sem EAN e o estoque padrão.
    expect(within(vela).getByText('#K7P2Q')).toBeInTheDocument();
    expect(within(vela).getByText('Sem EAN')).toBeInTheDocument();
    expect(within(vela).getByText('30 un.')).toBeInTheDocument();
  });

  it('mostra os cards de promoções e de reposição com exemplos', async () => {
    mockProductsBackend();
    await renderPage();

    const promotions = screen.getByRole('region', {
      name: 'Promoções vigentes',
    });
    expect(promotions).toHaveTextContent('1 produto');
    expect(promotions).toHaveTextContent('Ex: Caixinha de Som BT Portátil');
    const restock = screen.getByRole('region', { name: 'Alerta de reposição' });
    expect(restock).toHaveTextContent('1 crítico');
    expect(restock).toHaveTextContent('Ex: Pilha AA Alcalina 4un');
  });

  it('o rodapé tem a contagem e a paginação, sem o aviso do PDV', async () => {
    mockProductsBackend();
    await renderPage();

    expect(
      screen.getByText('Exibindo 1 a 6 de 7 produtos'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/PDV/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Página 1' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

describe('Produtos & Preços — filtros e busca', () => {
  it('"Estoque baixo" mostra só os produtos abaixo do mínimo, a partir da página 1', async () => {
    mockProductsBackend();
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: 'Página 2' }));

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filtrar por estoque' }),
      'baixo',
    );

    expect(visibleProductNames()).toEqual(['Pilha AA Alcalina 4un']);
    expect(
      screen.getByText('Exibindo 1 a 1 de 1 produtos'),
    ).toBeInTheDocument();
  });

  it.each([
    ['promocao', ['Caixinha de Som BT Portátil']],
    ['mais-vendido', ['Café Especial Moído 500g']],
    ['reposicao', ['Pilha AA Alcalina 4un']],
    ['inativo', ['Vela Aromática']],
  ])('Status %s', async (status, expected) => {
    mockProductsBackend();
    const user = await renderPage();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filtrar por status' }),
      status,
    );

    expect(visibleProductNames()).toEqual(expected);
  });

  it.each([
    ['o código com "#"', '#EL-890', 'Caixinha de Som BT Portátil'],
    ['o código sem "#"', 'ac-110', 'Relógio Simples Minimalista'],
    ['o EAN', '7898877112040', 'Café Especial Moído 500g'],
    ['a marca', 'deskcare', 'Mouse Pad Ergonômico'],
  ])('a busca acha %s', async (_, search, expected) => {
    mockProductsBackend();
    const user = await renderPage();

    await user.type(
      screen.getByRole('textbox', { name: 'Buscar produtos' }),
      search,
    );

    expect(visibleProductNames()).toEqual([expected]);
  });

  it('"Ver estoque baixo →" leva à tela de Estoque já filtrada pela situação crítica', async () => {
    mockProductsBackend();
    render(
      <MemoryRouter initialEntries={['/produtos']}>
        <Routes>
          <Route path="/produtos" element={<ProductsPage />} />
          <Route path="/estoque" element={<StockProbe />} />
        </Routes>
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await within(await findRow('Pilha AA')).findByText('Reposição');

    await user.click(screen.getByRole('button', { name: /Ver estoque baixo/ }));
    expect(
      await screen.findByText('Estoque: situação critical'),
    ).toBeInTheDocument();
  });

  it('"Ver todos →" filtra as promoções', async () => {
    mockProductsBackend();
    const user = await renderPage();

    await user.click(screen.getByRole('button', { name: /Ver todos/ }));
    expect(
      screen.getByRole('combobox', { name: 'Filtrar por status' }),
    ).toHaveValue('promocao');
    expect(visibleProductNames()).toEqual(['Caixinha de Som BT Portátil']);
  });

  it('"Limpar filtros" volta para a lista toda e leva o foco para a busca', async () => {
    mockProductsBackend();
    const user = await renderPage();
    const clear = screen.getByRole('button', { name: 'Limpar filtros' });
    expect(clear).toBeDisabled();

    const search = screen.getByRole('textbox', { name: 'Buscar produtos' });
    await user.type(search, 'pilha');
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filtrar por categoria' }),
      'Eletrônicos',
    );
    await user.click(clear);

    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(
      screen.getByRole('combobox', { name: 'Filtrar por categoria' }),
    ).toHaveValue('');
    expect(
      screen.getByText('Exibindo 1 a 6 de 7 produtos'),
    ).toBeInTheDocument();
  });
});

describe('Produtos & Preços — Exportar planilha', () => {
  it('exporta a planilha das linhas filtradas', async () => {
    mockProductsBackend();
    const user = await renderPage();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filtrar por categoria' }),
      'Eletrônicos',
    );

    await user.click(screen.getByRole('button', { name: /Exportar planilha/ }));

    expect(downloadCsv).toHaveBeenCalledTimes(1);
    const [fileName, rows] = vi.mocked(downloadCsv).mock.calls[0];
    expect(fileName).toMatch(/^produtos-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(rows).toHaveLength(3);
    expect(rows[0][0]).toBe('Produto');
    expect(rows).toContainEqual([
      'Pilha AA Alcalina 4un',
      'PowerMax',
      'Longa Duração',
      '#EL-012',
      '7891033481023',
      'Eletrônicos',
      4,
      'un',
      20,
      '8,20',
      '15,90',
      '20,90',
      '',
      '',
      'Reposição',
      'Sim',
    ]);
    // A Caixinha em promoção leva o preço "de" e o fim que o backend manda.
    const caixinha = rows.find((row) => String(row[0]).startsWith('Caixinha'));
    expect(caixinha?.slice(12, 15)).toEqual([
      '124,90',
      '10/11/2026',
      'Promoção -17%',
    ]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Planilha exportada: 2 produtos',
    );
  });
});

describe('Produtos & Preços — celular', () => {
  it('o cartão mostra o código, a pílula de estoque e o preço "de" da promoção', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === PHONE_MEDIA_QUERY,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    mockProductsBackend({ products: FIGMA_PRODUCTS });
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );

    const list = await screen.findByRole('list', { name: 'Produtos' });
    const card = within(list)
      .getByRole('heading', { name: 'Caixinha de Som BT Portátil' })
      .closest('li')!;
    expect(card).toHaveTextContent('#EL-890');
    expect(await within(card).findByText('12 un.')).toBeInTheDocument();
    expect(within(card).getByText('R$ 119,90').closest('s')).not.toBeNull();
    expect(card).toHaveTextContent('R$ 99,90');
  });
});
