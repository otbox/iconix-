import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadCsv } from '../../../infrastructure/browser/downloadCsv.js';
import { ProductsPage } from './ProductsPage.js';
import { mockProductsBackend } from './productsTestBackend.js';

vi.mock('../../../infrastructure/browser/downloadCsv.js', () => ({
  downloadCsv: vi.fn(),
}));

// O leitor manda os dígitos quase juntos (menos de 50ms entre eles). Disparar as
// teclas de uma vez imita isso sem depender do tempo da máquina, que com
// muitos testes rodando juntos passava do limite e fazia o teste falhar.
function scanBarcode(code: string, target: Element = document.body) {
  act(() => {
    for (const key of code) fireEvent.keyDown(target, { key });
    fireEvent.keyDown(target, { key: 'Enter' });
  });
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(downloadCsv).mockReset();
});

function getRow(name: string) {
  return screen.getByRole('row', { name: new RegExp(name) });
}

function getCheckbox(name: string) {
  return screen.getByRole('checkbox', { name: `Selecionar ${name}` });
}

// O estoque chega depois da lista: o selo Reposição só aparece com ele.
async function renderPage() {
  const user = userEvent.setup();
  render(<ProductsPage />);
  await within(await screen.findByRole('row', { name: /Pilha AA/ })).findByText(
    'Reposição',
  );
  return user;
}

function mockPrint() {
  return vi.spyOn(window, 'print').mockImplementation(() => {});
}

function printedLabels() {
  const sheet = screen.getByRole('region', {
    name: 'Etiquetas para impressão',
  });
  return within(sheet)
    .getAllByRole('article')
    .map((label) => label.getAttribute('aria-label'));
}

describe('Produtos & Preços — seleção e etiquetas', () => {
  it('a caixa do cabeçalho marca e desmarca todas as linhas da página', async () => {
    mockProductsBackend();
    const user = await renderPage();
    const selectPage = screen.getByRole('checkbox', {
      name: 'Selecionar todos os produtos da página',
    });

    await user.click(getCheckbox('Tricô Acolhedor'));
    // Só parte da página marcada: o traço (indeterminate).
    expect(selectPage).not.toBeChecked();
    expect(selectPage).toHaveProperty('indeterminate', true);

    await user.click(selectPage);
    expect(selectPage).toBeChecked();
    expect(getCheckbox('Pilha AA Alcalina 4un')).toBeChecked();
    expect(getCheckbox('Relógio Simples Minimalista')).toBeChecked();

    await user.click(selectPage);
    expect(getCheckbox('Tricô Acolhedor')).not.toBeChecked();
  });

  it('F8 abre a impressão com as etiquetas das duas linhas marcadas', async () => {
    mockProductsBackend();
    const print = mockPrint();
    const user = await renderPage();

    await user.click(getCheckbox('Pilha AA Alcalina 4un'));
    await user.click(getCheckbox('Café Especial Moído 500g'));
    await user.keyboard('{F8}');

    expect(print).toHaveBeenCalledTimes(1);
    // Na ordem da lista, com nome, preço, código e EAN.
    expect(printedLabels()).toEqual([
      'Café Especial Moído 500g',
      'Pilha AA Alcalina 4un',
    ]);
    const pilha = screen.getByRole('article', {
      name: 'Pilha AA Alcalina 4un',
    });
    expect(pilha).toHaveTextContent('R$ 15,90');
    expect(pilha).toHaveTextContent('#EL-012');
    expect(pilha).toHaveTextContent('EAN 7891033481023');
  });

  it('F8 sem nenhuma linha marcada só avisa', async () => {
    mockProductsBackend();
    const print = mockPrint();
    const user = await renderPage();

    await user.keyboard('{F8}');

    expect(print).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Marque os produtos na lista para imprimir as etiquetas.',
    );
  });

  it('o ícone de etiqueta imprime a etiqueta do produto da linha', async () => {
    mockProductsBackend();
    const print = mockPrint();
    const user = await renderPage();

    await user.click(
      screen.getByRole('button', {
        name: 'Imprimir etiqueta de Tricô Acolhedor',
      }),
    );

    expect(print).toHaveBeenCalledTimes(1);
    expect(printedLabels()).toEqual(['Tricô Acolhedor']);
  });

  it('o chip "[F8] Imprimir Etiquetas" faz o mesmo que a tecla', async () => {
    mockProductsBackend();
    const print = mockPrint();
    const user = await renderPage();

    await user.click(getCheckbox('Tricô Acolhedor'));
    await user.click(
      screen.getByRole('button', { name: 'F8 Imprimir Etiquetas' }),
    );

    expect(print).toHaveBeenCalledTimes(1);
    expect(printedLabels()).toEqual(['Tricô Acolhedor']);
  });
});

describe('Produtos & Preços — teclas', () => {
  it('F6 abre o cadastro, e o foco volta para "Novo Produto" ao fechar', async () => {
    mockProductsBackend();
    const user = await renderPage();

    await user.keyboard('{F6}');

    expect(
      screen.getByRole('dialog', { name: 'Novo Produto' }),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Novo Produto/ })).toHaveFocus();
  });

  it('F7 exporta a planilha', async () => {
    mockProductsBackend();
    const user = await renderPage();

    await user.keyboard('{F7}');

    expect(downloadCsv).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: /Exportar planilha/ }),
    ).toHaveAttribute('aria-keyshortcuts', 'F7');
  });

  it('Espaço marca a linha em foco', async () => {
    mockProductsBackend();
    const user = await renderPage();

    // Um clique na linha (fora dos botões) põe o foco nela.
    await user.click(within(getRow('Mouse Pad')).getByText('Informática'));
    expect(getRow('Mouse Pad')).toHaveFocus();
    await user.keyboard(' ');
    expect(getCheckbox('Mouse Pad Ergonômico')).toBeChecked();
    await user.keyboard(' ');
    expect(getCheckbox('Mouse Pad Ergonômico')).not.toBeChecked();
  });

  it('com o formulário aberto, F6 e Espaço não disparam os atalhos da página', async () => {
    mockProductsBackend();
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: /Novo Produto/ }));
    expect(
      screen.getByRole('dialog', { name: 'Novo Produto' }),
    ).toBeInTheDocument();

    await user.keyboard('{F6}');
    // Um leitor de tela que ignora o aria-modal ainda alcança a linha atrás.
    act(() => getRow('Mouse Pad').focus());
    await user.keyboard(' ');

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(getCheckbox('Mouse Pad Ergonômico')).not.toBeChecked();
  });

  it('o chip "[F2] Busca" leva o foco para a busca', async () => {
    mockProductsBackend();
    const user = await renderPage();

    await user.click(screen.getByRole('button', { name: 'F2 Busca' }));

    expect(
      screen.getByRole('textbox', { name: 'Buscar produtos' }),
    ).toHaveFocus();
  });

  it('o leitor de código de barras põe o EAN na busca e destaca o produto', async () => {
    mockProductsBackend();
    const user = await renderPage();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filtrar por categoria' }),
      'Alimentos',
    );
    // O leitor manda os dígitos e o Enter de uma vez, fora de um campo.
    (document.activeElement as HTMLElement).blur();

    scanBarcode('7891033481023');

    expect(
      screen.getByRole('textbox', { name: 'Buscar produtos' }),
    ).toHaveValue('7891033481023');
    // A categoria escondia a Pilha: os outros filtros saem.
    expect(
      screen.getByRole('combobox', { name: 'Filtrar por categoria' }),
    ).toHaveValue('');
    const row = getRow('Pilha AA');
    expect(row).toHaveAttribute('aria-current', 'true');
    expect(row).toHaveFocus();
    expect(screen.getAllByRole('row')).toHaveLength(2);

    // Com a linha em foco, o Espaço já a marca.
    await user.keyboard(' ');
    expect(getCheckbox('Pilha AA Alcalina 4un')).toBeChecked();
  });

  it('o EAN lido que não está cadastrado oferece abrir o cadastro já com ele', async () => {
    mockProductsBackend();
    const user = await renderPage();
    (document.activeElement as HTMLElement).blur();

    scanBarcode('7890000000000');

    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent('Código 7890000000000 não cadastrado.');
    expect(
      screen.getByText('Nenhum produto encontrado para os filtros aplicados.'),
    ).toBeInTheDocument();

    await user.click(
      within(notice).getByRole('button', { name: 'Cadastrar com este código' }),
    );

    const form = screen.getByRole('dialog', { name: 'Novo Produto' });
    expect(within(form).getByLabelText('Código de barras (EAN)')).toHaveValue(
      '7890000000000',
    );
  });

  it('o F6 com o aviso na tela cadastra com o código lido', async () => {
    mockProductsBackend();
    const user = await renderPage();
    (document.activeElement as HTMLElement).blur();
    scanBarcode('7890000000000');

    await user.keyboard('{F6}');

    expect(
      within(
        screen.getByRole('dialog', { name: 'Novo Produto' }),
      ).getByLabelText('Código de barras (EAN)'),
    ).toHaveValue('7890000000000');
  });

  it('o aviso some ao mudar a busca', async () => {
    mockProductsBackend();
    const user = await renderPage();
    (document.activeElement as HTMLElement).blur();
    scanBarcode('7890000000000');

    await user.clear(screen.getByRole('textbox', { name: 'Buscar produtos' }));

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('no cadastro, o código de um produto da lista mostra o nome dele e "Abrir produto" abre a edição', async () => {
    mockProductsBackend();
    const user = await renderPage();
    await user.click(screen.getByRole('button', { name: /Novo Produto/ }));
    await user.type(screen.getByLabelText(/Nome/), 'Pilha nova');
    const form = screen.getByRole('dialog', { name: 'Novo Produto' });
    act(() => form.focus());

    // Com o formulário aberto, a leitura chega no próprio formulário.
    scanBarcode('7891033481023', form);

    expect(
      screen.getByText(/Este código já é do produto/).parentElement,
    ).toHaveTextContent('Este código já é do produto Pilha AA Alcalina 4un.');
    await user.click(screen.getByRole('button', { name: 'Abrir produto' }));
    await user.click(screen.getByRole('button', { name: 'Descartar' }));

    const edit = screen.getByRole('dialog', { name: 'Editar produto' });
    expect(within(edit).getByLabelText(/Nome/)).toHaveValue(
      'Pilha AA Alcalina 4un',
    );
    expect(screen.queryByRole('dialog', { name: 'Novo Produto' })).toBeNull();
  });

  it('pede outra leitura quando o código lido não é um EAN válido', async () => {
    mockProductsBackend();
    await renderPage();
    (document.activeElement as HTMLElement).blur();

    scanBarcode('7890000000001');

    expect(screen.getByRole('status')).toHaveTextContent(
      'Código 7890000000001 não reconhecido. Leia de novo.',
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Produtos & Preços — Reajuste em Lote', () => {
  it('+10% nas duas linhas marcadas salva no backend, atualiza a lista e avisa', async () => {
    const { patchCalls } = mockProductsBackend();
    const user = await renderPage();
    await user.click(getCheckbox('Pilha AA Alcalina 4un'));
    await user.click(getCheckbox('Café Especial Moído 500g'));

    await user.click(screen.getByRole('button', { name: 'Reajuste em Lote' }));
    const dialog = screen.getByRole('dialog', { name: 'Reajuste em Lote' });
    expect(dialog).toHaveAccessibleDescription(
      'Muda o preço de venda de 2 produtos marcados.',
    );
    const percent = within(dialog).getByLabelText('Porcentagem');
    expect(percent).toHaveFocus();
    await user.type(percent, '10');

    // Prévia "de → para".
    const preview = within(dialog).getByRole('region', {
      name: 'Prévia do reajuste',
    });
    expect(preview).toHaveTextContent(/R\$ 32,50 → passa para R\$ 35,75/);
    expect(preview).toHaveTextContent(/R\$ 15,90 → passa para R\$ 17,49/);

    await user.click(
      within(dialog).getByRole('button', { name: 'Aplicar reajuste' }),
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(patchCalls()).toEqual([
      { path: '/api/v1/products/cafe', cashPrice: '3575' },
      { path: '/api/v1/products/pilha', cashPrice: '1749' },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Preços atualizados: 2 produtos',
    );
    expect(
      await within(getRow('Pilha AA')).findByText('17,49'),
    ).toBeInTheDocument();
    expect(
      within(getRow('Café Especial')).getByText('35,75'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Reajuste em Lote' }),
    ).toHaveFocus();
  });

  it('com uma falha, diz quantos foram salvos e qual falhou', async () => {
    const { patchCalls } = mockProductsBackend({ failPatchFor: ['cafe'] });
    const user = await renderPage();
    await user.click(getCheckbox('Pilha AA Alcalina 4un'));
    await user.click(getCheckbox('Café Especial Moído 500g'));
    await user.click(screen.getByRole('button', { name: 'Reajuste em Lote' }));
    const dialog = screen.getByRole('dialog', { name: 'Reajuste em Lote' });

    await user.click(within(dialog).getByRole('radio', { name: 'Reduzir' }));
    await user.type(within(dialog).getByLabelText('Porcentagem'), '5');
    await user.click(
      within(dialog).getByRole('button', { name: 'Aplicar reajuste' }),
    );

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('1 de 2 preços salvos.');
    expect(alert).toHaveTextContent(
      'Café Especial Moído 500g: erro no servidor',
    );
    expect(patchCalls()).toHaveLength(2);
    expect(
      within(dialog).getByRole('button', { name: 'Fechar' }),
    ).toHaveFocus();
    // O que foi salvo já aparece na lista: R$ 15,90 - 5% = R$ 15,11.
    expect(
      await within(getRow('Pilha AA')).findByText('15,11'),
    ).toBeInTheDocument();
  });

  it('sem linha marcada, vale para a lista filtrada; porcentagem inválida não envia', async () => {
    const { patchCalls } = mockProductsBackend();
    const user = await renderPage();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filtrar por categoria' }),
      'Eletrônicos',
    );
    await user.click(screen.getByRole('button', { name: 'Reajuste em Lote' }));
    const dialog = screen.getByRole('dialog', { name: 'Reajuste em Lote' });
    expect(dialog).toHaveAccessibleDescription(
      'Nenhuma linha marcada: muda o preço de venda de 2 produtos da lista filtrada.',
    );

    await user.click(within(dialog).getByRole('radio', { name: 'Reduzir' }));
    await user.type(within(dialog).getByLabelText('Porcentagem'), '100');
    await user.click(
      within(dialog).getByRole('button', { name: 'Aplicar reajuste' }),
    );

    expect(
      within(dialog).getByLabelText('Porcentagem'),
    ).toHaveAccessibleDescription('A redução precisa ser menor que 100%.');
    expect(patchCalls()).toHaveLength(0);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Reajuste em Lote' }),
    ).toHaveFocus();
  });
});

describe('Produtos & Preços — histórico de preço', () => {
  it('abre a lista de preços do produto, do atual ao mais antigo', async () => {
    mockProductsBackend();
    const user = await renderPage();
    const historyButton = screen.getByRole('button', {
      name: 'Histórico de preço de Pilha AA Alcalina 4un',
    });

    await user.click(historyButton);

    const dialog = screen.getByRole('dialog', { name: 'Histórico de preço' });
    expect(dialog).toHaveAccessibleDescription('Pilha AA Alcalina 4un');
    const prices = await within(dialog).findAllByRole('listitem');
    // O exemplo do Figma tem dois preços anteriores; o atual é o real.
    expect(prices).toHaveLength(3);
    expect(prices[0]).toHaveTextContent('R$ 15,90');
    expect(prices[0]).toHaveTextContent('Atual');
    expect(prices[2]).toHaveTextContent('R$ 13,90');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(historyButton).toHaveFocus();
  });
});
