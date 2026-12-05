import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { simulateBarcodeScan } from '../../hooks/simulateBarcodeScan.js';
import {
  getRow,
  mockBackend,
  PILHA_EAN,
  renderStockPage,
  TEST_NOW,
} from './stockPageTestKit.js';

/** EAN-13 válido que nenhum produto tem. */
const UNKNOWN_EAN = '7891000100103';
/** O EAN da Caixinha de Som BT no Figma. */
const CAIXINHA_EAN = '7893322119011';

let fetchSpy: ReturnType<typeof mockBackend>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
  localStorage.clear();
  fetchSpy = mockBackend();
});

afterEach(() => {
  vi.useRealTimers();
});

function getSearch() {
  return screen.getByRole('searchbox', {
    name: 'Buscar por código, EAN ou nome',
  });
}

async function openEntryMode() {
  const view = await renderStockPage();
  await view.user.click(screen.getByRole('button', { name: 'Modo entrada' }));
  const panel = screen.getByRole('region', { name: 'Modo entrada' });
  return { ...view, panel };
}

function getQuantity(panel: HTMLElement, name: string) {
  return within(panel).getByRole('textbox', { name: `Quantidade de ${name}` });
}

// Os POST da entrada em lote, com o corpo.
function batchCalls() {
  return fetchSpy.mock.calls
    .filter(
      ([input, init]) =>
        init?.method === 'POST' &&
        String(input).replace(BACKEND_BASE_PATH, '') ===
          '/api/v1/stock/movements/batch',
    )
    .map(([, init]) => JSON.parse(String(init!.body)));
}

describe('Modo entrada (#300)', () => {
  it('cada leitura soma 1 na lista da entrada, sem mexer na busca', async () => {
    const { panel } = await openEntryMode();
    document.body.focus();

    simulateBarcodeScan(PILHA_EAN, document.body);
    expect(
      await within(panel).findByText('Pilha AA Alcalina 4un'),
    ).toBeInTheDocument();
    expect(getQuantity(panel, 'Pilha AA Alcalina 4un')).toHaveValue('1');

    simulateBarcodeScan(PILHA_EAN, document.body);
    await waitFor(() =>
      expect(getQuantity(panel, 'Pilha AA Alcalina 4un')).toHaveValue('2'),
    );
    simulateBarcodeScan(CAIXINHA_EAN, document.body);
    expect(
      await within(panel).findByText('Caixinha de Som BT'),
    ).toBeInTheDocument();

    expect(within(panel).getByText('2 produtos • 3 un')).toBeInTheDocument();
    expect(getSearch()).toHaveValue('');
  });

  it('a leitura com o foco na quantidade soma e o campo fica como estava', async () => {
    const { panel } = await openEntryMode();
    simulateBarcodeScan(PILHA_EAN, document.body);
    const quantity = await waitFor(() =>
      getQuantity(panel, 'Pilha AA Alcalina 4un'),
    );

    quantity.focus();
    simulateBarcodeScan(PILHA_EAN, quantity);

    await waitFor(() => expect(quantity).toHaveValue('2'));
  });

  it('ajusta a quantidade e confirma: entra a quantidade ajustada, numa chamada só', async () => {
    const { user, panel } = await openEntryMode();
    simulateBarcodeScan(PILHA_EAN, document.body);
    simulateBarcodeScan(CAIXINHA_EAN, document.body);
    const quantity = await waitFor(() =>
      getQuantity(panel, 'Pilha AA Alcalina 4un'),
    );
    await waitFor(() =>
      expect(within(panel).getByText('Caixinha de Som BT')).toBeVisible(),
    );

    await user.clear(quantity);
    await user.type(quantity, '5');
    await user.click(
      within(panel).getByRole('button', { name: 'Confirmar entrada' }),
    );

    expect(
      await screen.findByText('Entrada registrada: 6 unidades de 2 produtos'),
    ).toBeInTheDocument();
    expect(batchCalls()).toEqual([
      {
        date: '2026-10-05',
        items: [
          { productId: 'caixinha', quantity: 1 },
          { productId: 'pilha', quantity: 5 },
        ],
      },
    ]);
    // A Pilha tinha 4 un: a linha da tabela recarrega com 9.
    await waitFor(() =>
      expect(within(getRow(/Pilha AA/)).getByText('09 un')).toBeVisible(),
    );
    expect(
      within(panel).getByText('Nenhum produto lido ainda.'),
    ).toBeInTheDocument();
  });

  it('quantidade apagada não confirma e avisa, sem chamar o backend', async () => {
    const { user, panel } = await openEntryMode();
    simulateBarcodeScan(PILHA_EAN, document.body);
    const quantity = await waitFor(() =>
      getQuantity(panel, 'Pilha AA Alcalina 4un'),
    );

    await user.clear(quantity);
    await user.click(
      within(panel).getByRole('button', { name: 'Confirmar entrada' }),
    );

    expect(
      within(panel).getByText(
        'Informe a quantidade de cada produto, um número inteiro a partir de 1.',
      ),
    ).toBeInTheDocument();
    expect(quantity).toHaveAttribute('aria-invalid', 'true');
    expect(batchCalls()).toEqual([]);
  });

  it('código não cadastrado: "não encontrado" e o atalho abre o cadastro com o código', async () => {
    const { user, panel } = await openEntryMode();

    simulateBarcodeScan(UNKNOWN_EAN, document.body);

    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      `Código ${UNKNOWN_EAN} não encontrado.`,
    );
    await user.click(
      within(panel).getByRole('button', {
        name: 'Cadastrar produto com este código',
      }),
    );
    const form = await screen.findByRole('dialog', { name: 'Novo Produto' });
    expect(within(form).getByLabelText(/Código de barras/)).toHaveValue(
      UNKNOWN_EAN,
    );
    expect(
      within(panel).getByText('Nenhum produto lido ainda.'),
    ).toBeInTheDocument();
  });

  it('código interno digitado à mão também entra', async () => {
    const { user, panel } = await openEntryMode();

    await user.type(
      within(panel).getByLabelText('Código de barras ou código interno'),
      '#el-890{Enter}',
    );

    expect(
      await within(panel).findByText('Caixinha de Som BT'),
    ).toBeInTheDocument();
  });

  it('o backend recusa o lote (produto excluído): avisa e mantém a lista', async () => {
    const { user, panel } = await openEntryMode();
    simulateBarcodeScan(PILHA_EAN, document.body);
    await within(panel).findByText('Pilha AA Alcalina 4un');
    const base = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (input, init) =>
      String(input).endsWith('/api/v1/stock/movements/batch')
        ? Response.json(
            { statusCode: 404, message: 'Nenhum produto com o código pilha.' },
            { status: 404 },
          )
        : base(input, init),
    );

    await user.click(
      within(panel).getByRole('button', { name: 'Confirmar entrada' }),
    );

    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'Nada foi gravado: Nenhum produto com o código pilha.',
    );
    expect(getQuantity(panel, 'Pilha AA Alcalina 4un')).toHaveValue('1');
  });

  it('sair do modo devolve a leitura à busca da tela', async () => {
    const { user, panel } = await openEntryMode();
    simulateBarcodeScan(PILHA_EAN, document.body);
    await within(panel).findByText('Pilha AA Alcalina 4un');

    // Com itens lidos, sair pede confirmação.
    await user.click(
      within(panel).getByRole('button', { name: 'Sair do modo entrada' }),
    );
    await user.click(
      within(panel).getByRole('button', { name: 'Descartar e sair' }),
    );
    expect(
      screen.queryByRole('region', { name: 'Modo entrada' }),
    ).not.toBeInTheDocument();

    simulateBarcodeScan(CAIXINHA_EAN, document.body);
    await waitFor(() => expect(getSearch()).toHaveValue(CAIXINHA_EAN));
    expect(batchCalls()).toEqual([]);
  });
});
