import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StockMovement } from '../../../domain/stock/stock.types.js';
import {
  mockBackend,
  mockPhoneScreen,
  renderApp,
  renderStockPage,
  TEST_NOW,
} from './stockPageTestKit.js';

// "Lista de Movimentações" e "Impacto no Balanço" (#180), pelos critérios de
// aceite: a quebra de 2 aparece como saída ao custo, compra de 10 a R$ 8,20
// e quebra de 2 dão R$ 82,00 de entrada e R$ 16,40 de perda, e o inventário
// que contou 3 a menos é saída de 3.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

let nextId = 1;
function movement(
  changes: Partial<StockMovement> &
    Pick<StockMovement, 'type' | 'previousStock' | 'resultingStock'>,
): StockMovement {
  const id = nextId++;
  return {
    id: `mov-${id}`,
    productId: 'cafe',
    quantity: Math.abs(changes.resultingStock - changes.previousStock),
    date: '2026-10-05',
    createdAt: new Date(2026, 9, 5, 9, id % 60).toISOString(),
    unitCost: 820,
    ...changes,
  };
}

const PURCHASE = movement({
  type: 'purchase',
  previousStock: 0,
  resultingStock: 10,
  invoiceNumber: '4412',
});
const BREAKAGE = movement({
  type: 'breakage',
  previousStock: 10,
  resultingStock: 8,
  reason: 'Embalagem violada',
});

async function openList(movements: StockMovement[]) {
  mockBackend(undefined, movements);
  const { user } = await renderStockPage();
  await user.click(screen.getByRole('button', { name: 'Movimentações' }));
  const dialog = screen.getByRole('dialog', { name: 'Movimentações' });
  return { user, dialog };
}

describe('lista de movimentações (#180)', () => {
  it('mostra a quebra de 2 como saída ao custo, e o resumo com a entrada e a perda', async () => {
    const { dialog } = await openList([PURCHASE, BREAKAGE]);

    const row = await within(dialog).findByRole('row', { name: /Quebra/ });
    expect(within(row).getByText('Quebra / Avaria')).toBeInTheDocument();
    expect(within(row).getByText('Saída')).toBeInTheDocument();
    expect(within(row).getByText('-2 un')).toBeInTheDocument();
    expect(within(row).getByText('R$ 16,40')).toBeInTheDocument();
    expect(
      within(row).getByText('Motivo: Embalagem violada'),
    ).toBeInTheDocument();

    const impact = within(dialog).getByRole('region', {
      name: 'Impacto no balanço',
    });
    expect(
      within(impact).getByText('Entradas ao custo').parentElement,
    ).toHaveTextContent('R$ 82,00');
    expect(
      within(impact).getByText('Perdas / quebras ao custo').parentElement,
    ).toHaveTextContent('R$ 16,40');
  });

  it('mostra o inventário que contou 3 a menos como saída de 3 ao custo', async () => {
    const { dialog } = await openList([
      movement({
        type: 'inventory',
        previousStock: 37,
        resultingStock: 34,
        quantity: 34,
        unitCost: 1000,
      }),
    ]);

    const row = await within(dialog).findByRole('row', { name: /Inventário/ });
    expect(
      within(row).getByText('= 34 un (ajuste de -3 un)'),
    ).toBeInTheDocument();
    expect(within(row).getByText('R$ 30,00')).toBeInTheDocument();
  });

  it('filtra por tipo e pagina de 10 em 10', async () => {
    const sales = Array.from({ length: 12 }, () =>
      movement({ type: 'sale', previousStock: 10, resultingStock: 9 }),
    );
    const { user, dialog } = await openList([PURCHASE, ...sales]);

    expect(
      await within(dialog).findByText('Mostrando 1 a 10 de 13 movimentações'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Próxima' }));
    expect(
      within(dialog).getByText('Mostrando 11 a 13 de 13 movimentações'),
    ).toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText('Tipo'), 'Compra');
    expect(
      await within(dialog).findByText('Mostrando 1 a 1 de 1 movimentação'),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('row', { name: /Venda PDV/ }),
    ).not.toBeInTheDocument();
  });

  it('avisa o período invertido e mostra o vazio do período', async () => {
    const { user, dialog } = await openList([]);

    expect(
      await within(dialog).findByText('Nenhuma movimentação no período'),
    ).toBeInTheDocument();
    const from = within(dialog).getByLabelText('De');
    await user.clear(from);
    await user.type(from, '2026-12-01');

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'O início do período não pode ser depois do fim.',
    );
  });

  it('mostra o erro com "Tentar novamente", que busca de novo', async () => {
    const fetchSpy = mockBackend(undefined, [PURCHASE]);
    const answer = fetchSpy.getMockImplementation();
    let failing = true;
    fetchSpy.mockImplementation(async (input, init) => {
      if (failing && String(input).includes('/stock/movements')) {
        throw new TypeError('Failed to fetch');
      }
      return answer!(input, init);
    });
    const { user } = await renderStockPage();
    await user.click(screen.getByRole('button', { name: 'Movimentações' }));
    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as movimentações.',
    );
    failing = false;
    await user.click(
      within(dialog).getByRole('button', { name: 'Tentar novamente' }),
    );

    await waitFor(() =>
      expect(
        within(dialog).getByRole('row', { name: /Compra/ }),
      ).toBeInTheDocument(),
    );
  });

  it('no celular, mostra cada movimentação num card', async () => {
    mockPhoneScreen();
    mockBackend(undefined, [BREAKAGE]);
    const { user } = renderApp();
    await screen.findByRole('list', { name: 'Estoque' }, { timeout: 5000 });
    await user.click(
      screen.getAllByRole('button', { name: 'Movimentações' })[0],
    );
    const dialog = screen.getByRole('dialog', { name: 'Movimentações' });

    const card = await within(dialog).findByRole('listitem');
    expect(within(card).getByText('Quebra / Avaria')).toBeInTheDocument();
    expect(within(card).getByText('-2 un')).toBeInTheDocument();
    expect(within(card).getByText('Ao custo: R$ 16,40')).toBeInTheDocument();
  });
});
