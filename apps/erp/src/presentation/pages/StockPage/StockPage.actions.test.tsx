import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StockMovement } from '../../../domain/stock/stock.types.js';
import { NETWORK_ERROR_MESSAGE } from '../../../application/product/productSaveError.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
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
    name: 'Código de Barras (EAN) ou Código Interno',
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
      screen.getByRole('searchbox', { name: 'Buscar por código, EAN ou nome' }),
    ).not.toHaveFocus();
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
      supplierName: 'Distrib. Elétrica',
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
      screen.getByRole('searchbox', { name: 'Buscar por código, EAN ou nome' }),
    ).toHaveFocus();
  });

  it('com um produto só na tela, o Espaço marca esse', async () => {
    const { user } = await renderStockPage();
    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar por código, EAN ou nome' }),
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
      screen.getByRole('searchbox', { name: 'Buscar por código, EAN ou nome' }),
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

describe('alterar o mínimo pelo ⋮ (#184)', () => {
  const MINIMUMS_KEY = 'iconix.erp.minimosEstoqueProvisorios';
  const CAIXINHA = 'Caixinha de Som BT';

  // A Caixinha do Figma tem 12 un. (mín. 10, ideal 25): um ajuste de 4 deixa
  // as 8 un. dos critérios da task.
  function seedCaixinhaWith8Units() {
    const adjustment: StockMovement = {
      id: 'quebra',
      productId: 'caixinha',
      type: 'adjustment',
      quantity: 4,
      date: '2026-10-05',
      reason: 'Quebra',
      createdAt: '2026-10-05T10:00:00.000Z',
      previousStock: 12,
      resultingStock: 8,
    };
    localStorage.setItem(MOVEMENTS_KEY, JSON.stringify([adjustment]));
  }

  function getCriticalChip() {
    return screen.getByRole('button', { name: /^Críticos \(\d+\)$/ });
  }

  function getUrgentCard() {
    return screen.getByRole('region', { name: 'Reposição urgente' });
  }

  async function openMinStockDialog(
    user: Awaited<ReturnType<typeof renderStockPage>>['user'],
    name: string,
  ) {
    const more = within(getRow(new RegExp(name))).getByRole('button', {
      name: `Mais ações de ${name}`,
    });
    await user.click(more);
    await user.click(screen.getByRole('menuitem', { name: 'Alterar mínimo' }));
    const dialog = screen.getByRole('dialog', { name: 'Alterar mínimo' });
    return {
      more,
      dialog,
      field: within(dialog).getByLabelText('Mínimo (un)'),
    };
  }

  function patchCalls(fetchSpy: ReturnType<typeof mockBackend>) {
    return fetchSpy.mock.calls.filter(([, init]) => init?.method === 'PATCH');
  }

  it('8 un. e mínimo 10 → 5: sai do filtro Críticos, o contador e o card diminuem, e o foco volta ao ⋮', async () => {
    seedCaixinhaWith8Units();
    const { user } = await renderStockPage();
    expect(getCriticalChip()).toHaveAccessibleName('Críticos (2)');
    await user.click(getCriticalChip());
    expect(getRow(new RegExp(CAIXINHA))).toBeInTheDocument();

    const { dialog, field } = await openMinStockDialog(user, CAIXINHA);
    expect(dialog).toHaveAccessibleDescription(CAIXINHA);
    expect(field).toHaveValue('10');
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, '5');
    await user.click(
      within(dialog).getByRole('button', { name: 'Salvar mínimo' }),
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expectNotice(`Mínimo de ${CAIXINHA} alterado para 5 un`);
    // Sem recarregar: a linha sai do filtro, e o chip e o card contam 1.
    expect(
      screen.queryByRole('row', { name: new RegExp(CAIXINHA) }),
    ).not.toBeInTheDocument();
    expect(getCriticalChip()).toHaveAccessibleName('Críticos (1)');
    expect(
      within(getUrgentCard()).getByText('1 Produto Crítico'),
    ).toBeInTheDocument();
    // O ⋮ saiu da lista com a linha: o foco vai para o título.
    expect(getTitle()).toHaveFocus();
  });

  it('8 un. e mínimo 5 → 12: vira crítico na hora, também em Produtos & Preços', async () => {
    seedCaixinhaWith8Units();
    localStorage.setItem(MINIMUMS_KEY, JSON.stringify({ caixinha: 5 }));
    const { user, router } = await renderStockPage();
    const row = getRow(new RegExp(CAIXINHA));
    expect(within(row).queryByText('Crítico')).not.toBeInTheDocument();
    expect(getCriticalChip()).toHaveAccessibleName('Críticos (1)');

    const { more, field } = await openMinStockDialog(user, CAIXINHA);
    expect(field).toHaveValue('5');
    await user.clear(field);
    await user.type(field, '12{Enter}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    const updated = getRow(new RegExp(CAIXINHA));
    expect(within(updated).getByText('Crítico')).toBeInTheDocument();
    expect(within(updated).getByText('12 un')).toBeInTheDocument();
    expect(more).toHaveFocus();
    expect(getCriticalChip()).toHaveAccessibleName('Críticos (2)');
    expect(
      within(getUrgentCard()).getByText('2 Produtos Críticos'),
    ).toBeInTheDocument();

    // Produtos & Preços: o selo e o filtro "Reposição" usam o mínimo novo.
    await act(() => router.navigate(ROUTE_PATHS.products));
    const productRow = await screen.findByRole('row', {
      name: new RegExp(CAIXINHA),
    });
    expect(
      await within(productRow).findByText('Reposição'),
    ).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filtrar por status' }),
      'reposicao',
    );
    expect(
      screen.getByRole('row', { name: new RegExp(CAIXINHA) }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('row', { name: /Café Especial/ }),
    ).not.toBeInTheDocument();
  });

  it.each(['-3', '2,5', '2.5', ''])(
    'o mínimo "%s" mostra o erro e nada é enviado',
    async (text) => {
      const fetchSpy = mockBackend();
      const { user } = await renderStockPage();
      const { dialog, field } = await openMinStockDialog(user, CAIXINHA);

      await user.clear(field);
      if (text) await user.type(field, text);
      await user.click(
        within(dialog).getByRole('button', { name: 'Salvar mínimo' }),
      );

      expect(within(dialog).getByRole('alert')).toHaveTextContent(
        'Informe o mínimo, um número inteiro a partir de zero.',
      );
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveFocus();
      expect(patchCalls(fetchSpy)).toHaveLength(0);
      expect(localStorage.getItem(MINIMUMS_KEY)).toBeNull();
    },
  );

  it('com o backend fora do ar: "Salvando..." desabilitado, depois o erro, e o mínimo anterior continua', async () => {
    const fetchSpy = mockBackend();
    const { user } = await renderStockPage();
    let failRequest: (error: Error) => void = () => {};
    fetchSpy.mockImplementation(
      () =>
        new Promise<Response>((_, reject) => {
          failRequest = reject;
        }),
    );
    const { dialog, field } = await openMinStockDialog(user, CAIXINHA);

    await user.clear(field);
    await user.type(field, '3');
    await user.click(
      within(dialog).getByRole('button', { name: 'Salvar mínimo' }),
    );

    const saving = within(dialog).getByRole('button', { name: 'Salvando...' });
    expect(saving).toHaveAttribute('aria-disabled', 'true');
    expect(field).toHaveAttribute('readonly');
    // Esc não fecha durante o envio.
    await user.keyboard('{Escape}');
    expect(dialog).toBeInTheDocument();

    await act(async () => failRequest(new TypeError('Failed to fetch')));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      NETWORK_ERROR_MESSAGE,
    );
    expect(
      within(dialog).getByRole('button', { name: 'Salvar mínimo' }),
    ).toHaveAttribute('aria-disabled', 'false');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    const row = getRow(new RegExp(CAIXINHA));
    expect(within(row).getByText('10 un')).toBeInTheDocument();
    expect(localStorage.getItem(MINIMUMS_KEY)).toBeNull();
  });

  it('o produto excluído no backend (404) avisa no diálogo', async () => {
    const fetchSpy = mockBackend();
    const { user } = await renderStockPage();
    fetchSpy.mockResolvedValue(
      Response.json(
        { statusCode: 404, message: 'Produto não encontrado' },
        { status: 404 },
      ),
    );
    const { dialog, field } = await openMinStockDialog(user, CAIXINHA);

    await user.clear(field);
    await user.type(field, '3{Enter}');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Este produto não está mais cadastrado. Atualize a lista e tente novamente.',
    );
  });
});

describe('barra de atalhos (#259)', () => {
  function getShortcutsBar() {
    return screen.getByRole('region', { name: 'Atalhos:' });
  }

  function getChip(name: string) {
    return within(getShortcutsBar()).getByRole('button', { name });
  }

  it('cada chip é um botão com a tecla; o F7 diz "Movimentações", que é o que ele abre', async () => {
    await renderStockPage();

    const chips = within(getShortcutsBar()).getAllByRole('button', {
      name: /^(F2|F6|F7|F8|Espaço|L) /,
    });
    expect(
      chips.map((chip) => [
        chip.textContent,
        chip.getAttribute('aria-keyshortcuts'),
      ]),
    ).toEqual([
      ['F2 Buscar', 'F2'],
      ['F6 Nova Entrada', 'F6'],
      ['F7 Movimentações', 'F7'],
      ['F8 Balanço', 'F8'],
      ['Espaço Selecionar', 'Space'],
      ['L Leitor', 'L'],
    ]);
    expect(screen.queryByText('Histórico NF')).not.toBeInTheDocument();
  });

  it('F7, F6 e F8 clicados fazem o mesmo que as teclas', async () => {
    const { user } = await renderStockPage();

    await user.click(getChip('F7 Movimentações'));
    expect(
      screen.getByRole('dialog', { name: 'Movimentações' }),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(getChip('F6 Nova Entrada'));
    let panel = await findPanel();
    expectOpenedOn(panel, 'Entrada por NF/Compra', 'Compra com NF-e');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(getChip('F8 Balanço'));
    panel = await findPanel();
    expectOpenedOn(panel, 'Ajuste Manual / Balanço', 'Inventário Geral');
  });

  it('F2 e L levam o foco à busca', async () => {
    const { user } = await renderStockPage();
    const search = screen.getByRole('searchbox', {
      name: 'Buscar por código, EAN ou nome',
    });

    await user.click(getChip('F2 Buscar'));
    expect(search).toHaveFocus();

    await user.click(getChip('L Leitor'));
    expect(search).toHaveFocus();
  });

  it('"Espaço Selecionar" marca a última linha em foco e devolve o foco a ela', async () => {
    const { user } = await renderStockPage();
    const row = getRow(/Café Especial/);
    await user.click(within(row).getByText('Prateleira C-01'));
    expect(row).toHaveFocus();

    await user.click(getChip('Espaço Selecionar'));

    expect(
      within(row).getByRole('checkbox', {
        name: 'Selecionar Café Especial Moído 500g',
      }),
    ).toBeChecked();
    expect(row).toHaveFocus();
  });

  it('"Espaço Selecionar" sem linha em foco só avisa', async () => {
    const { user } = await renderStockPage();

    await user.click(getChip('Espaço Selecionar'));

    expectNotice(
      'Clique numa linha da lista e aperte Espaço para selecioná-la.',
    );
    expect(screen.queryByRole('checkbox', { checked: true })).toBeNull();
  });
});
