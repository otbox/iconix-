import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadCsv } from '../../../infrastructure/browser/downloadCsv.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import {
  getProductRows,
  getRow,
  mockBackend,
  PILHA_EAN,
  renderApp,
  renderStockPage,
  TEST_NOW,
} from './stockPageTestKit.js';

vi.mock('../../../infrastructure/browser/downloadCsv.js', () => ({
  downloadCsv: vi.fn(),
}));

beforeEach(() => {
  // Só o relógio é falso: "Hoje" e "Ontem" ficam fixos, e os tempos do
  // userEvent continuam de verdade.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
  localStorage.clear();
  vi.mocked(downloadCsv).mockReset();
  mockBackend();
});

afterEach(() => {
  vi.useRealTimers();
});

function getSearch() {
  return screen.getByRole('searchbox', {
    name: 'Buscar por código, EAN ou nome',
  });
}

function getCriticalChip() {
  return screen.getByRole('button', { name: /^Críticos \(\d+\)$/ });
}

// O nome de cada linha, tirado da caixa de marcar ("Selecionar <nome>").
function productNames() {
  return getProductRows().map((row) =>
    within(row)
      .getByRole('checkbox')
      .getAttribute('aria-label')!
      .replace('Selecionar ', ''),
  );
}

describe('tela Gestão & Movimentação de Estoque', () => {
  it('abre pelo menu e mostra o título, os três cards, os filtros e a tabela do Figma', async () => {
    const { user, router } = renderApp(ROUTE_PATHS.products);

    await user.click(
      within(
        await screen.findByRole('complementary', { name: 'Menu' }),
      ).getByRole('link', { name: 'Gestão & Estoque' }),
    );

    expect(router.state.location.pathname).toBe(ROUTE_PATHS.stock);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Gestão & Movimentação de Estoque',
      }),
    ).toBeInTheDocument();
    await screen.findByRole('row', { name: /Pilha AA Alcalina 4un/ });

    // Trilha, versão e o resumo do cabeçalho.
    const trail = screen.getByRole('navigation', { name: 'Trilha' });
    expect(
      within(trail).getByRole('link', { name: 'Catálogo' }),
    ).toHaveAttribute('href', ROUTE_PATHS.products);
    expect(within(trail).getByText('Gestão de Estoque')).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByText('v2.4')).toBeInTheDocument();
    expect(screen.getByText('20 monitorados')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '1 crítico, mostrar só eles' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Última contagem: Hoje, 08:30'),
    ).toBeInTheDocument();
    for (const [name, key] of [
      ['Movimentações', 'F7'],
      ['Balanço', 'F8'],
      ['Nova Entrada / Ajuste', 'F6'],
    ]) {
      expect(screen.getByRole('button', { name })).toHaveAttribute(
        'aria-keyshortcuts',
        key,
      );
    }

    // Os três cards.
    const critical = screen.getByRole('region', { name: 'Reposição urgente' });
    expect(within(critical).getByText('1 Produto Crítico')).toBeInTheDocument();
    expect(within(critical).getByText('Abaixo do Mín')).toBeInTheDocument();
    expect(
      within(critical).getByText('Pilha AA Alcalina 4un'),
    ).toBeInTheDocument();
    const entries = screen.getByRole('region', { name: 'Entradas do dia' });
    expect(within(entries).getByText('+84 unidades')).toBeInTheDocument();
    expect(within(entries).getByText('Hoje')).toBeInTheDocument();
    expect(
      within(entries).getByText('Recebido: NF-e #4412 • #4409'),
    ).toBeInTheDocument();
    expect(within(entries).getByText('2 NFs')).toBeInTheDocument();
    const accuracy = screen.getByRole('region', {
      name: 'Acurácia de inventário',
    });
    expect(within(accuracy).getByText('98,4% Conferido')).toBeInTheDocument();
    expect(
      within(accuracy).getByText('Último balanço físico há 3 dias'),
    ).toBeInTheDocument();

    // Os filtros.
    expect(getSearch()).toHaveAttribute(
      'placeholder',
      'Buscar por Código, EAN ou Nome... [F2]',
    );
    expect(screen.getByRole('combobox', { name: 'Categoria:' })).toHaveValue(
      '',
    );
    expect(screen.getByRole('combobox', { name: 'Situação:' })).toHaveValue(
      'all',
    );
    // Sem GET /api/v1/stock/locations, não há lista de locais (#258).
    expect(
      screen.queryByRole('combobox', { name: 'Local:' }),
    ).not.toBeInTheDocument();
    expect(getCriticalChip()).toHaveAccessibleName('Críticos (1)');
    expect(
      screen.getByRole('button', { name: 'Recarregar e limpar filtros' }),
    ).toBeInTheDocument();

    // A tabela, com as colunas do Figma e a página 1 de 6 linhas.
    expect(
      screen.getAllByRole('columnheader').map((cell) => cell.textContent),
    ).toEqual([
      '',
      'Produto & Código',
      'Localização',
      'Estoque atual',
      'Mínimo',
      'Ideal',
      'Última entrada',
      'Ações',
    ]);
    expect(productNames()).toEqual([
      'Pilha AA Alcalina 4un',
      'Tricô Acolhedor Tam M/G',
      'Café Especial Moído 500g',
      'Caixinha de Som BT',
      'Mouse Pad Ergonômico',
      'Relógio Minimalista Couro',
    ]);
    expect(screen.getByText('Exibindo 1 a 6 de 20')).toBeInTheDocument();
  });

  it('mostra a Pilha AA crítica como no Figma, com o botão Repor', async () => {
    await renderStockPage();
    const pilha = getRow(/Pilha AA Alcalina 4un/);

    expect(within(pilha).getByText('Crítico')).toBeInTheDocument();
    expect(within(pilha).getByText('#EL-012')).toBeInTheDocument();
    expect(within(pilha).getByText(`EAN: ${PILHA_EAN}`)).toBeInTheDocument();
    // A categoria é a real do produto, e não o "Eletro" do Figma.
    expect(within(pilha).getByText('Eletrônicos')).toBeInTheDocument();
    expect(within(pilha).getByText('Corredor A-02')).toBeInTheDocument();
    expect(within(pilha).getByText('Gaveta 01 (Balcão)')).toBeInTheDocument();
    expect(within(pilha).getByText('04 un')).toBeInTheDocument();
    expect(within(pilha).getByText('-16 un p/ mín')).toBeInTheDocument();
    expect(within(pilha).getByText('20 un')).toBeInTheDocument();
    expect(within(pilha).getByText('60 un')).toBeInTheDocument();
    expect(within(pilha).getByText('28/05/2024')).toBeInTheDocument();
    expect(
      within(pilha).getByText('Distrib. Elétrica (NF #4110)'),
    ).toBeInTheDocument();
    expect(
      within(pilha).getByRole('button', {
        name: 'Repor Pilha AA Alcalina 4un',
      }),
    ).toBeInTheDocument();
    expect(
      within(pilha).queryByRole('button', { name: /^Entrada/ }),
    ).not.toBeInTheDocument();
  });

  it('mostra as outras situações e datas das linhas do Figma', async () => {
    await renderStockPage();

    const caixinha = getRow(/Caixinha de Som BT/);
    expect(within(caixinha).getByText('Atenção')).toBeInTheDocument();
    expect(within(caixinha).getByText('12 un')).toBeInTheDocument();
    expect(within(caixinha).getByText('+2 un p/ mín')).toBeInTheDocument();
    expect(
      within(caixinha).getByRole('button', {
        name: 'Entrada de Caixinha de Som BT',
      }),
    ).toBeInTheDocument();

    const trico = getRow(/Tricô Acolhedor/);
    expect(within(trico).getByText('Normal')).toBeInTheDocument();
    expect(within(trico).getByText('Acima do mín')).toBeInTheDocument();
    expect(within(trico).getByText('Ontem, 16:20')).toBeInTheDocument();

    const cafe = getRow(/Café Especial/);
    expect(within(cafe).getByText('Saudável')).toBeInTheDocument();
    expect(within(cafe).getByText('Hoje, 07:45')).toBeInTheDocument();
    expect(within(cafe).getByText('Torrefação (NF #4412)')).toBeInTheDocument();

    expect(
      within(getRow(/Mouse Pad/)).getByText('Regular'),
    ).toBeInTheDocument();
  });
});

describe('filtros', () => {
  it('o chip "Críticos (N)" mostra só os abaixo do mínimo e, de novo, volta todos', async () => {
    const { user } = await renderStockPage();
    const chip = getCriticalChip();

    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(productNames()).toEqual(['Pilha AA Alcalina 4un']);
    expect(screen.getByRole('combobox', { name: 'Situação:' })).toHaveValue(
      'critical',
    );

    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    expect(getProductRows()).toHaveLength(6);
    expect(screen.getByText('Exibindo 1 a 6 de 20')).toBeInTheDocument();
  });

  it('"Filtrar" do card e "1 crítico" do cabeçalho ligam o chip', async () => {
    const { user } = await renderStockPage();

    await user.click(
      screen.getByRole('button', { name: /Filtrar os produtos críticos/ }),
    );
    expect(getCriticalChip()).toHaveAttribute('aria-pressed', 'true');
    expect(productNames()).toEqual(['Pilha AA Alcalina 4un']);

    await user.click(getCriticalChip());
    await user.click(
      screen.getByRole('button', { name: '1 crítico, mostrar só eles' }),
    );
    expect(productNames()).toEqual(['Pilha AA Alcalina 4un']);
  });

  it('a busca pelo EAN da Pilha AA deixa só ela, e sem acento acha o Café', async () => {
    const { user } = await renderStockPage();

    await user.type(getSearch(), PILHA_EAN);
    expect(productNames()).toEqual(['Pilha AA Alcalina 4un']);

    await user.clear(getSearch());
    await user.type(getSearch(), 'cafe especial moido');
    expect(productNames()).toEqual(['Café Especial Moído 500g']);

    await user.clear(getSearch());
    await user.type(getSearch(), '#ac-304');
    expect(productNames()).toEqual(['Mouse Pad Ergonômico']);
  });

  it('a leitura do leitor de código de barras fora da busca também filtra', async () => {
    await renderStockPage();

    // O leitor "digita" os dígitos bem rápido e termina com Enter.
    for (const key of [...PILHA_EAN, 'Enter']) {
      fireEvent.keyDown(document.body, { key });
    }

    expect(getSearch()).toHaveValue(PILHA_EAN);
    expect(productNames()).toEqual(['Pilha AA Alcalina 4un']);
  });

  it('Categoria, Situação e Local filtram e voltam para a página 1', async () => {
    // Os locais vêm só do backend: aqui a rota responde com as vitrines.
    const fetchSpy = mockBackend();
    const backend = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (input, init) =>
      String(input).endsWith('/api/v1/stock/locations')
        ? Response.json([{ id: 'vitrines', name: 'Vitrines' }])
        : backend(input, init),
    );
    const { user } = await renderStockPage();

    await user.click(screen.getByRole('button', { name: 'Página 2' }));
    expect(screen.getByText('Exibindo 7 a 12 de 20')).toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Categoria:' }),
      'Eletrônicos',
    );
    expect(productNames()).toEqual([
      'Pilha AA Alcalina 4un',
      'Caixinha de Som BT',
      'Mouse Pad Ergonômico',
    ]);
    expect(screen.getByText('Exibindo 1 a 3 de 3')).toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Situação:' }),
      'warning',
    );
    expect(productNames()).toEqual(['Caixinha de Som BT']);

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Categoria:' }),
      '',
    );
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Situação:' }),
      'all',
    );
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Local:' }),
      'vitrines',
    );
    expect(productNames()).toEqual([
      'Caixinha de Som BT',
      'Relógio Minimalista Couro',
    ]);
  });

  it('avisa quando nenhum produto passa pelos filtros', async () => {
    const { user } = await renderStockPage();

    await user.type(getSearch(), 'não existe');

    expect(
      screen.getByText('Nenhum produto encontrado para os filtros aplicados.'),
    ).toBeInTheDocument();
  });

  it('recarregar busca de novo e limpa os filtros', async () => {
    const fetchSpy = mockBackend();
    const { user } = await renderStockPage();
    await user.type(getSearch(), 'cafe');
    await user.click(getCriticalChip());
    const productFetches = () =>
      fetchSpy.mock.calls.filter(([input]) =>
        String(input).endsWith('/api/v1/products'),
      ).length;
    const before = productFetches();

    await user.click(
      screen.getByRole('button', { name: 'Recarregar e limpar filtros' }),
    );

    expect(getSearch()).toHaveValue('');
    expect(getCriticalChip()).toHaveAttribute('aria-pressed', 'false');
    await screen.findByText('Exibindo 1 a 6 de 20');
    expect(productFetches()).toBeGreaterThan(before);
  });
});

describe('paginação', () => {
  it('"Itens por pág" em 15 mostra até 15 linhas e recalcula as páginas', async () => {
    const { user } = await renderStockPage();
    expect(
      screen.getByRole('button', { name: 'Página 4' }),
    ).toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Itens por pág:' }),
      '15',
    );

    expect(getProductRows()).toHaveLength(15);
    expect(screen.getByText('Exibindo 1 a 15 de 20')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Página 3' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(getProductRows()).toHaveLength(5);
    expect(screen.getByText('Exibindo 16 a 20 de 20')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Próxima página' }),
    ).toBeDisabled();
  });
});

describe('exportar', () => {
  it('com linhas marcadas, baixa uma planilha só com elas', async () => {
    const { user } = await renderStockPage();

    await user.click(
      screen.getByRole('checkbox', {
        name: 'Selecionar Pilha AA Alcalina 4un',
      }),
    );
    await user.click(
      screen.getByRole('checkbox', {
        name: 'Selecionar Café Especial Moído 500g',
      }),
    );
    expect(screen.getByText('2 selecionados')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Exportar' }));

    expect(downloadCsv).toHaveBeenCalledTimes(1);
    const [fileName, rows] = vi.mocked(downloadCsv).mock.calls[0];
    expect(fileName).toBe('estoque-2026-10-05.csv');
    expect(rows[0]).toEqual([
      'Código',
      'EAN',
      'Produto',
      'Categoria',
      'Situação',
      'Local',
      'Sublocal',
      'Estoque atual',
      'Mínimo',
      'Ideal',
      'Unidade',
      'Última entrada',
      'Fornecedor',
      'NF',
    ]);
    expect(rows.slice(1)).toEqual([
      [
        'EL-012',
        PILHA_EAN,
        'Pilha AA Alcalina 4un',
        'Eletrônicos',
        'Crítico',
        'Corredor A-02',
        'Gaveta 01 (Balcão)',
        4,
        20,
        60,
        'un',
        '28/05/2024, 10:15',
        'Distrib. Elétrica',
        '4110',
      ],
      expect.arrayContaining(['AL-402', 'Café Especial Moído 500g', 45]),
    ]);
  });

  it('sem marcação, exporta as linhas filtradas', async () => {
    const { user } = await renderStockPage();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Categoria:' }),
      'Eletrônicos',
    );

    await user.click(screen.getByRole('button', { name: 'Exportar' }));

    const [, rows] = vi.mocked(downloadCsv).mock.calls[0];
    expect(rows.slice(1).map((row) => row[2])).toEqual([
      'Pilha AA Alcalina 4un',
      'Caixinha de Som BT',
      'Mouse Pad Ergonômico',
    ]);
  });

  it('"marcar todos" marca a página inteira', async () => {
    const { user } = await renderStockPage();
    const all = screen.getByRole('checkbox', {
      name: 'Selecionar todos desta página',
    });

    await user.click(all);
    expect(screen.getByText('6 selecionados')).toBeInTheDocument();
    await user.click(all);
    await waitFor(() =>
      expect(screen.queryByText(/selecionados?$/)).not.toBeInTheDocument(),
    );
  });
});
