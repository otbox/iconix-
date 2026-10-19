import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StockMovement } from '../../../domain/stock/stock.types.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import {
  ALL_PRODUCTS,
  getRow,
  mockBackend,
  mockPhoneScreen,
  renderApp,
  renderStockPage,
  TEST_NOW,
} from './stockPageTestKit.js';

const MOVEMENTS_KEY = 'iconix.erp.movimentacoesEstoqueProvisorias';

// Os produtos do kit custam R$ 8,20.
function movement(
  changes: Partial<StockMovement> &
    Pick<StockMovement, 'id' | 'productId' | 'type' | 'quantity'>,
): StockMovement {
  return {
    date: '2026-10-05',
    createdAt: new Date(2026, 9, 5, 9, 0).toISOString(),
    previousStock: 4,
    resultingStock: 4,
    unitCost: 820,
    ...changes,
  };
}

function storeMovements(movements: StockMovement[]) {
  localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(movements));
}

async function openList() {
  const result = await renderStockPage();
  await result.user.click(
    screen.getByRole('button', { name: 'Movimentações' }),
  );
  const dialog = screen.getByRole('dialog', { name: 'Movimentações' });
  await waitFor(() =>
    expect(
      within(dialog).queryByText('Carregando movimentações...'),
    ).not.toBeInTheDocument(),
  );
  return { ...result, dialog };
}

function getImpact(dialog: HTMLElement) {
  return within(dialog).getByRole('region', {
    name: 'Impacto no Balanço de Estoque',
  });
}

// Valor do card, achado pelo título.
function getCardValue(impact: HTMLElement, title: string) {
  return within(impact).getByText(title).nextElementSibling?.textContent;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('lista de movimentações e impacto no balanço (#180)', () => {
  it('a quebra de 2 un. registrada no painel aparece como saída, com o valor ao custo', async () => {
    mockBackend();
    const { user } = await renderStockPage();

    // Caixinha de Som: 12 un. no exemplo do Figma.
    await user.click(
      screen.getByRole('button', { name: 'Ajuste de Caixinha de Som BT' }),
    );
    const panel = await screen.findByRole('dialog', {
      name: 'Nova Entrada & Movimentação',
    });
    await waitFor(() =>
      expect(
        within(panel).queryByText('Carregando produtos...'),
      ).not.toBeInTheDocument(),
    );
    await user.click(
      within(panel).getByRole('radio', { name: 'Quebra / Avaria' }),
    );
    const quantity = within(panel).getByLabelText('Quantidade a Remover');
    await user.clear(quantity);
    await user.type(quantity, '2');
    await user.click(
      within(panel).getByRole('button', { name: 'Confirmar Ajuste' }),
    );
    await screen.findByText('Quebra registrada');
    expect(getRow(/Caixinha de Som BT/)).toHaveTextContent('10 un');

    await user.click(screen.getByRole('button', { name: 'Movimentações' }));
    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });
    const row = await within(dialog).findByRole('row', { name: /Caixinha/ });
    expect(within(row).getByText('Quebra / Avaria')).toBeInTheDocument();
    // O sentido vem escrito para o leitor de tela; na tela, o sinal e a cor.
    expect(within(row).getByText('-2 un')).toHaveTextContent('Saída: -2 un');
    expect(within(row).getByText('-R$ 16,40')).toBeInTheDocument();
    expect(within(row).getByText('Estoque: 12 → 10 un')).toBeInTheDocument();
  });

  it('compra de 10 un. a R$ 8,20 e quebra de 2: entrada de R$ 82,00 e perda de R$ 16,40', async () => {
    storeMovements([
      movement({
        id: 'compra',
        productId: 'pilha',
        type: 'purchase',
        quantity: 10,
        supplierId: 'distrib-eletrica',
        invoiceNumber: '4412',
        resultingStock: 14,
      }),
      movement({
        id: 'quebra',
        productId: 'pilha',
        type: 'breakage',
        quantity: 2,
        previousStock: 14,
        resultingStock: 12,
        reason: 'Embalagem violada',
        createdAt: new Date(2026, 9, 5, 11, 0).toISOString(),
      }),
    ]);
    mockBackend();
    const { dialog } = await openList();

    const impact = getImpact(dialog);
    expect(within(impact).getByLabelText('Período')).toHaveValue('30d');
    expect(within(impact).getByText('06/09/2026 a 05/10/2026')).toBeVisible();
    expect(getCardValue(impact, 'Entradas ao custo')).toBe('R$ 82,00');
    expect(
      within(impact).getByText('1 compra registrada com NF-e'),
    ).toBeVisible();
    expect(getCardValue(impact, 'Perdas / quebras ao custo')).toBe('R$ 16,40');
    expect(within(impact).getByText('1 ocorrência registrada')).toBeVisible();
    expect(getCardValue(impact, 'Vendas (PDV) ao custo')).toBe('R$ 0,00');
    expect(within(impact).getByText('+R$ 65,60')).toBeVisible();

    // A mais nova primeiro, com o motivo e a NF.
    const rows = within(dialog).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(
      within(rows[0]).getByText('Motivo: Embalagem violada'),
    ).toBeVisible();
    expect(
      within(rows[1]).getByText('Distrib. Elétrica (NF #4412)'),
    ).toBeVisible();
    expect(within(rows[1]).getByText('+R$ 82,00')).toBeVisible();
    expect(
      within(dialog).getByText('Mostrando 1 a 2 de 2 movimentações'),
    ).toBeVisible();
  });

  it('o inventário que contou 3 un. a menos aparece como saída de 3, com o valor ao custo', async () => {
    storeMovements([
      movement({
        id: 'balanco',
        productId: 'cafe',
        type: 'inventory',
        quantity: 42,
        previousStock: 45,
        resultingStock: 42,
      }),
    ]);
    mockBackend();
    const { dialog } = await openList();

    const row = within(dialog).getByRole('row', { name: /Café Especial/ });
    expect(within(row).getByText('Inventário')).toBeVisible();
    expect(within(row).getByText('= 42 un')).toBeVisible();
    expect(within(row).getByText('(saída de 3 un)')).toBeVisible();
    expect(within(row).getByText('-R$ 24,60')).toBeVisible();
    expect(getCardValue(getImpact(dialog), 'Perdas / quebras ao custo')).toBe(
      'R$ 24,60',
    );
  });

  it('filtra pelo período, pelo tipo e pela busca; sem resultado, oferece limpar os filtros', async () => {
    storeMovements([
      movement({
        id: 'antiga',
        productId: 'pilha',
        type: 'purchase',
        quantity: 20,
        date: '2026-08-01',
        createdAt: new Date(2026, 7, 1, 9, 0).toISOString(),
      }),
      movement({
        id: 'ajuste',
        productId: 'relogio',
        type: 'adjustment',
        direction: 'in',
        quantity: 1,
      }),
    ]);
    mockBackend();
    const { dialog, user } = await openList();

    // A compra de agosto fica fora dos últimos 30 dias.
    expect(within(dialog).getAllByRole('row').slice(1)).toHaveLength(1);
    expect(within(dialog).getAllByRole('row')[1]).toHaveTextContent(
      'Ajuste manual',
    );
    await user.selectOptions(
      within(dialog).getByLabelText('Período'),
      'Todo o período',
    );
    expect(within(dialog).getAllByRole('row').slice(1)).toHaveLength(2);
    expect(getCardValue(getImpact(dialog), 'Entradas ao custo')).toBe(
      'R$ 172,20',
    );

    await user.selectOptions(
      within(dialog).getByLabelText('Tipo'),
      'Devolução para fornecedor',
    );
    expect(
      within(dialog).getByText('Nenhuma movimentação de estoque encontrada'),
    ).toBeVisible();
    expect(getCardValue(getImpact(dialog), 'Entradas ao custo')).toBe(
      'R$ 0,00',
    );
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Limpar filtros e ver recentes',
      }),
    );
    expect(within(dialog).getAllByRole('row').slice(1)).toHaveLength(2);

    await user.type(within(dialog).getByLabelText('Buscar'), 'relógio');
    const rows = within(dialog).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText('+1 un')).toHaveTextContent(
      'Entrada: +1 un',
    );
  });

  it('pagina de 10 em 10', async () => {
    storeMovements(
      Array.from({ length: 12 }, (_, i) =>
        movement({
          id: `compra-${i}`,
          productId: 'pilha',
          type: 'purchase',
          quantity: 1,
          createdAt: new Date(2026, 9, 5, 8, i).toISOString(),
        }),
      ),
    );
    mockBackend();
    const { dialog, user } = await openList();

    expect(within(dialog).getAllByRole('row').slice(1)).toHaveLength(10);
    await user.click(within(dialog).getByRole('button', { name: 'Página 2' }));
    expect(within(dialog).getAllByRole('row').slice(1)).toHaveLength(2);
    expect(
      within(dialog).getByText('Mostrando 11 a 12 de 12 movimentações'),
    ).toBeVisible();
  });

  it('mostra a venda do PDV que o backend devolver como saída, no card de vendas', async () => {
    const spy = mockBackend();
    const fallback = spy.getMockImplementation()!;
    spy.mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      if (path === '/api/v1/stock/movements') {
        return Response.json([
          movement({
            id: 'venda',
            productId: 'caixinha',
            type: 'sale',
            quantity: 1,
            previousStock: 12,
            resultingStock: 11,
            unitCost: 5500,
          }),
        ]);
      }
      return fallback(input, init);
    });
    const { dialog } = await openList();

    const row = within(dialog).getByRole('row', { name: /Caixinha/ });
    expect(within(row).getByText('Venda PDV')).toBeVisible();
    expect(within(row).getByText('-1 un')).toHaveTextContent('Saída: -1 un');
    const impact = getImpact(dialog);
    expect(getCardValue(impact, 'Vendas (PDV) ao custo')).toBe('R$ 55,00');
    expect(within(impact).getByText('1 saída no balcão')).toBeVisible();
    // Venda não é perda.
    expect(getCardValue(impact, 'Perdas / quebras ao custo')).toBe('R$ 0,00');
  });

  it('avisa o erro e tenta de novo', async () => {
    const spy = mockBackend();
    const fallback = spy.getMockImplementation()!;
    let failures = 1;
    spy.mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      if (path === '/api/v1/stock/movements' && failures > 0) {
        failures -= 1;
        return Response.json({ statusCode: 500 }, { status: 500 });
      }
      return fallback(input, init);
    });
    const { dialog, user } = await openList();

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as movimentações.',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Tentar novamente' }),
    );

    expect(
      await within(dialog).findByText('Nenhuma movimentação registrada ainda.'),
    ).toBeVisible();
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('mostra o esqueleto enquanto carrega', async () => {
    const spy = mockBackend();
    const fallback = spy.getMockImplementation()!;
    let answer: (response: Response) => void = () => {};
    spy.mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      if (path === '/api/v1/stock/movements') {
        return new Promise<Response>((resolve) => {
          answer = resolve;
        });
      }
      return fallback(input, init);
    });
    const { user } = await renderStockPage();

    await user.click(screen.getByRole('button', { name: 'Movimentações' }));

    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'Carregando movimentações...',
    );
    answer(Response.json([]));
    expect(
      await within(dialog).findByText('Nenhuma movimentação registrada ainda.'),
    ).toBeVisible();
  });

  it('"Novo Ajuste" fecha a lista e abre o painel no ajuste, com o produto da lista', async () => {
    mockBackend();
    const { user } = await renderStockPage();
    await user.click(
      within(getRow(/Pilha AA/)).getByRole('button', {
        name: 'Mais ações de Pilha AA Alcalina 4un',
      }),
    );
    await user.click(
      screen.getByRole('menuitem', { name: 'Ver movimentações' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });

    await user.click(
      within(dialog).getByRole('button', { name: 'Novo Ajuste' }),
    );

    const panel = await screen.findByRole('dialog', {
      name: 'Nova Entrada & Movimentação',
    });
    expect(screen.getAllByRole('dialog')).toEqual([panel]);
    expect(
      within(panel).getByRole('tab', { name: 'Ajuste Manual / Balanço' }),
    ).toHaveAttribute('aria-selected', 'true');
    await waitFor(() =>
      expect(
        within(panel).getByRole('combobox', {
          name: 'Código de Barras (EAN) ou SKU',
        }),
      ).toHaveValue('7891033481023 - Pilha AA Alcalina 4un'),
    );
  });
});

describe('lista de movimentações no celular (#180)', () => {
  it('troca a tabela pelos cartões', async () => {
    mockPhoneScreen();
    storeMovements([
      movement({
        id: 'quebra',
        productId: 'pilha',
        type: 'breakage',
        quantity: 1,
        resultingStock: 3,
        reason: 'Queda no salão',
      }),
    ]);
    mockBackend(ALL_PRODUCTS);
    const { user } = renderApp();
    await screen.findByRole('list', { name: 'Estoque' });

    await user.click(screen.getByRole('button', { name: 'Movimentações' }));
    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });
    const card = await within(dialog).findByRole('listitem');

    expect(within(dialog).queryByRole('table')).not.toBeInTheDocument();
    expect(within(card).getByText('Quebra / Avaria')).toBeVisible();
    expect(within(card).getByText('Pilha AA Alcalina 4un')).toBeVisible();
    expect(within(card).getByText('Motivo: Queda no salão')).toBeVisible();
    expect(within(card).getByText('-1 un')).toHaveTextContent('Saída: -1 un');
    expect(within(card).getByText('-R$ 8,20')).toBeVisible();
  });
});
