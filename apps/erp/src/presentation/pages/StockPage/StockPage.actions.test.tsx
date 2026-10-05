import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StockMovement } from '../../../domain/stock/stock.types.js';
import {
  getRow,
  mockBackend,
  PILHA_EAN,
  renderStockPage,
  TEST_NOW,
} from './stockPageTestKit.js';

const MOVEMENTS_KEY = 'iconix.erp.movimentacoesEstoqueProvisorias';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
  localStorage.clear();
  mockBackend();
});

afterEach(() => {
  vi.useRealTimers();
});

function expectNotice(text: string) {
  expect(screen.getByText(text)).toBeInTheDocument();
}

function getTitle() {
  return screen.getByRole('heading', {
    level: 1,
    name: 'Gestão & Movimentação de Estoque',
  });
}

// O painel busca os produtos de novo ao abrir: ele está pronto quando o
// "Carregando produtos..." sai do campo do código.
async function findPanel() {
  const panel = await screen.findByRole('dialog', {
    name: 'Nova Entrada & Movimentação',
  });
  await waitFor(() =>
    expect(
      within(panel).queryByText('Carregando produtos...'),
    ).not.toBeInTheDocument(),
  );
  return panel;
}

function getCodeField(panel: HTMLElement) {
  return within(panel).getByRole('combobox', {
    name: 'Código de Barras (EAN) ou SKU',
  });
}

// Aba e Tipo de Operação com que o painel abriu.
function expectOpenedOn(panel: HTMLElement, tab: string, operation: string) {
  expect(within(panel).getByRole('tab', { name: tab })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(within(panel).getByRole('radio', { name: operation })).toBeChecked();
}

describe('painel Nova Entrada & Movimentação (#134)', () => {
  it('"Nova Entrada / Ajuste" abre o painel vazio, com o foco no código, e o Esc devolve o foco ao botão', async () => {
    const { user } = await renderStockPage();
    const button = screen.getByRole('button', {
      name: 'Nova Entrada / Ajuste',
    });

    await user.click(button);

    const panel = await findPanel();
    expectOpenedOn(panel, 'Entrada por NF/Compra', 'Compra com NF-e');
    expect(getCodeField(panel)).toHaveValue('');
    expect(getCodeField(panel)).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('"Repor" abre a entrada da Pilha AA com +56 un.; ao gravar, a linha sai do crítico e a etiqueta vai para a impressão', async () => {
    vi.spyOn(window, 'print').mockImplementation(() => {});
    const { user } = await renderStockPage();

    await user.click(
      screen.getByRole('button', { name: 'Repor Pilha AA Alcalina 4un' }),
    );

    const panel = await findPanel();
    expectOpenedOn(panel, 'Entrada por NF/Compra', 'Compra com NF-e');
    expect(getCodeField(panel)).toHaveValue(
      `${PILHA_EAN} - Pilha AA Alcalina 4un`,
    );
    expect(within(panel).getByLabelText('Quantidade a Adicionar')).toHaveValue(
      '56',
    );

    await user.type(within(panel).getByLabelText('Número da NF-e'), '4812');
    await user.click(
      within(panel).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expectNotice('Entrada registrada');
    // O painel grava pelo estoque da página: a linha muda na hora.
    const pilha = getRow(/Pilha AA Alcalina 4un/);
    expect(within(pilha).getByText('Normal')).toBeInTheDocument();
    expect(
      within(pilha).getByText('Distrib. Elétrica (NF #4812)'),
    ).toBeInTheDocument();
    // "Repor" virou "+ Entrada", e o foco voltou para ele.
    expect(
      within(pilha).getByRole('button', {
        name: 'Entrada de Pilha AA Alcalina 4un',
      }),
    ).toHaveFocus();
    // A etiqueta é a mesma folha de Produtos & Preços.
    expect(window.print).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('region', { name: 'Etiquetas para impressão' }),
    ).toHaveTextContent('Pilha AA Alcalina 4un');
  });

  it('"+ Entrada" abre a entrada com o produto, e "Ajuste", a aba de ajuste', async () => {
    const { user } = await renderStockPage();
    const entry = screen.getByRole('button', {
      name: 'Entrada de Café Especial Moído 500g',
    });

    await user.click(entry);
    let panel = await findPanel();
    expectOpenedOn(panel, 'Entrada por NF/Compra', 'Compra com NF-e');
    expect(getCodeField(panel)).toHaveValue(
      '7898877112040 - Café Especial Moído 500g',
    );
    await user.keyboard('{Escape}');
    expect(entry).toHaveFocus();

    await user.click(
      screen.getByRole('button', {
        name: 'Ajuste de Café Especial Moído 500g',
      }),
    );
    panel = await findPanel();
    expectOpenedOn(panel, 'Ajuste Manual / Balanço', 'Ajuste / Quebra');
    expect(getCodeField(panel)).toHaveValue(
      '7898877112040 - Café Especial Moído 500g',
    );
  });

  it('"Balanço" abre o Inventário Geral, sem produto', async () => {
    const { user } = await renderStockPage();

    await user.click(screen.getByRole('button', { name: 'Balanço' }));

    const panel = await findPanel();
    expectOpenedOn(panel, 'Ajuste Manual / Balanço', 'Inventário Geral');
    expect(getCodeField(panel)).toHaveValue('');
  });

  it('F6 e F8 fazem o mesmo que Nova Entrada e Balanço; sem botão de origem, o foco volta ao título', async () => {
    const { user } = await renderStockPage();

    await user.keyboard('{F6}');
    let panel = await findPanel();
    expectOpenedOn(panel, 'Entrada por NF/Compra', 'Compra com NF-e');
    expect(getCodeField(panel)).toHaveValue('');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getTitle()).toHaveFocus();

    await user.keyboard('{F8}');
    panel = await findPanel();
    expectOpenedOn(panel, 'Ajuste Manual / Balanço', 'Inventário Geral');
  });

  it('com o painel aberto, L leva ao código e as teclas da página ficam quietas', async () => {
    const { user } = await renderStockPage();
    await user.click(
      screen.getByRole('button', { name: 'Repor Pilha AA Alcalina 4un' }),
    );
    const panel = await findPanel();
    // Com o produto já escolhido, o foco começa no painel.
    expect(panel).toHaveFocus();

    // O F7 da página (Movimentações) não abre nada por trás do painel.
    await user.keyboard('{F7}');
    expect(screen.getAllByRole('dialog')).toEqual([panel]);

    await user.keyboard('l');
    expect(getCodeField(panel)).toHaveFocus();
    expect(
      screen.getByRole('searchbox', { name: 'Buscar por SKU, EAN ou nome' }),
    ).not.toHaveFocus();
  });

  it('"Ver Relatório" da acurácia avisa "Em breve"', async () => {
    const { user } = await renderStockPage();

    await user.click(
      screen.getByRole('button', { name: 'Ver Relatório de acurácia' }),
    );

    expectNotice('Em breve: relatório de acurácia do inventário');
  });
});

describe('movimentações', () => {
  it('"Movimentações" lista as registradas e, ao fechar com Esc, devolve o foco ao botão', async () => {
    const movement: StockMovement = {
      id: 'mov-1',
      productId: 'pilha',
      type: 'purchase',
      quantity: 56,
      date: '2026-10-05',
      supplierId: 'distrib-eletrica',
      invoiceNumber: '004812',
      createdAt: new Date(2026, 9, 5, 10, 30).toISOString(),
      previousStock: 4,
      resultingStock: 60,
    };
    localStorage.setItem(MOVEMENTS_KEY, JSON.stringify([movement]));
    const { user } = await renderStockPage();
    const button = screen.getByRole('button', { name: 'Movimentações' });

    await user.click(button);

    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });
    const item = await within(dialog).findByRole('listitem');
    expect(within(item).getByText('Compra com NF-e')).toBeInTheDocument();
    expect(within(item).getByText('+56 un')).toBeInTheDocument();
    expect(within(item).getByText('Pilha AA Alcalina 4un')).toBeInTheDocument();
    expect(within(item).getByText('Hoje, 10:30')).toBeInTheDocument();
    expect(within(item).getByText('Estoque: 4 → 60 un')).toBeInTheDocument();
    expect(
      within(item).getByText('Distrib. Elétrica (NF #004812)'),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('F7 abre a lista, que avisa quando não há movimentação; sem botão de origem, o foco volta ao título', async () => {
    const { user } = await renderStockPage();

    await user.keyboard('{F7}');

    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });
    expect(
      await within(dialog).findByText(/Nenhuma movimentação registrada ainda/),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    expect(getTitle()).toHaveFocus();
  });

  it('"Ver movimentações" do ⋮ mostra as do produto, com a última entrada', async () => {
    const { user } = await renderStockPage();
    const more = within(getRow(/Pilha AA/)).getByRole('button', {
      name: 'Mais ações de Pilha AA Alcalina 4un',
    });

    await user.click(more);
    const menu = screen.getByRole('menu', {
      name: 'Ações de Pilha AA Alcalina 4un',
    });
    expect(
      within(menu).getByRole('menuitem', { name: 'Editar produto' }),
    ).toHaveFocus();
    await user.keyboard('{ArrowDown}{Enter}');

    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });
    expect(dialog).toHaveAccessibleDescription('Pilha AA Alcalina 4un');
    expect(
      within(dialog).getByText(
        'Última entrada: 28/05/2024 • Distrib. Elétrica (NF #4110)',
      ),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(more).toHaveFocus();
  });

  it('Esc fecha o menu ⋮ e devolve o foco a ele', async () => {
    const { user } = await renderStockPage();
    const more = within(getRow(/Café Especial/)).getByRole('button', {
      name: 'Mais ações de Café Especial Moído 500g',
    });

    await user.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(more).toHaveFocus();
  });
});

describe('editar produto pelo ⋮', () => {
  it('abre o formulário de produto de hoje com os dados do produto', async () => {
    const { user } = await renderStockPage();
    const more = within(getRow(/Café Especial/)).getByRole('button', {
      name: 'Mais ações de Café Especial Moído 500g',
    });

    await user.click(more);
    await user.click(screen.getByRole('menuitem', { name: 'Editar produto' }));

    const form = await screen.findByRole('dialog', { name: 'Editar produto' });
    expect(within(form).getByLabelText(/Nome/)).toHaveValue(
      'Café Especial Moído 500g',
    );
  });
});

describe('atalhos de teclado', () => {
  it('Espaço marca a linha em foco, e L leva o foco à busca para o leitor', async () => {
    const { user } = await renderStockPage();
    const row = getRow(/Tricô Acolhedor/);
    const checkbox = within(row).getByRole('checkbox');

    row.focus();
    await user.keyboard(' ');
    expect(checkbox).toBeChecked();
    await user.keyboard(' ');
    expect(checkbox).not.toBeChecked();

    await user.keyboard('l');
    expect(
      screen.getByRole('searchbox', { name: 'Buscar por SKU, EAN ou nome' }),
    ).toHaveFocus();
  });

  it('com um produto só na tela, o Espaço marca esse', async () => {
    const { user } = await renderStockPage();
    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar por SKU, EAN ou nome' }),
      'EL-890',
    );
    getTitle().focus();

    await user.keyboard(' ');

    expect(
      within(getRow(/Caixinha de Som BT/)).getByRole('checkbox'),
    ).toBeChecked();
  });

  it('F2 do topo leva o foco à busca da tela de Estoque', async () => {
    const { user } = await renderStockPage();

    await user.keyboard('{F2}');

    expect(
      screen.getByRole('searchbox', { name: 'Buscar por SKU, EAN ou nome' }),
    ).toHaveFocus();
  });
});

describe('imprimir', () => {
  it('imprime só as linhas marcadas, e a folha sai quando a impressão fecha', async () => {
    let printed = '';
    vi.spyOn(window, 'print').mockImplementation(() => {
      printed = document.querySelector('[data-print-sheet]')?.textContent ?? '';
    });
    const { user } = await renderStockPage();
    await user.click(
      screen.getByRole('checkbox', {
        name: 'Selecionar Pilha AA Alcalina 4un',
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Imprimir' }));

    expect(window.print).toHaveBeenCalledTimes(1);
    expect(printed).toContain('1 produto');
    expect(printed).toContain('Pilha AA Alcalina 4un');
    expect(printed).toContain('#EL-012');
    expect(printed).not.toContain('Café Especial');

    // O navegador avisa que a janela de impressão fechou.
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(document.querySelector('[data-print-sheet]')).toBeNull();
  });

  it('sem marcação, imprime as linhas filtradas', async () => {
    let printed = '';
    vi.spyOn(window, 'print').mockImplementation(() => {
      printed = document.querySelector('[data-print-sheet]')?.textContent ?? '';
    });
    const { user } = await renderStockPage();

    await user.click(screen.getByRole('button', { name: 'Imprimir' }));

    expect(printed).toContain('20 produtos');
  });
});
