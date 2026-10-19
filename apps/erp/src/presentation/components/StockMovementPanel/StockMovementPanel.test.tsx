import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStock } from '../../../application/stock/useStock.js';
import type { Product } from '../../../domain/product/product.types.js';
import { getStockSituation } from '../../../domain/stock/stockRules.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { PHONE_MEDIA_QUERY } from '../../hooks/useMediaQuery.js';
import {
  StockMovementPanel,
  type StockMovementPanelProps,
} from './StockMovementPanel.js';
import { getTodayKey } from './stockMovementForm.js';

function makeProduct(
  overrides: Partial<Product> & Pick<Product, 'id' | 'name'>,
): Product {
  return {
    category: 'Eletrônicos',
    cashPrice: 1990,
    cardPrice: 2190,
    costPrice: 1000,
    description: null,
    imageUrl: 'http://localhost:9000/foto.jpg',
    imageKey: 'foto.jpg',
    isActiveInCatalog: true,
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
    ...overrides,
  };
}

// A Pilha AA do Figma: 4 un., mínimo 20, ideal 60, custo R$ 8,20 e preço
// R$ 15,90 (os preços são os reais do produto).
const PILHA = makeProduct({
  id: 'pilha',
  name: 'Pilha AA Alcalina 4un',
  cashPrice: 1590,
  cardPrice: 1749,
  costPrice: 820,
});
const CAIXINHA = makeProduct({
  id: 'caixinha',
  name: 'Caixinha de Som BT',
  cashPrice: 9990,
  cardPrice: 10989,
  costPrice: 5500,
});

// Backend de hoje: só o cadastro de produtos; o estoque responde como o
// NestJS responde a uma rota que ele não tem, e o painel usa o provisório.
function backendWithoutStock() {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      if (method === 'GET' && path === '/api/v1/products') {
        return Response.json([PILHA, CAIXINHA]);
      }
      return Response.json(
        { statusCode: 404, message: `Cannot ${method} ${path}` },
        { status: 404 },
      );
    });
}

// O jsdom não tem matchMedia; aqui ele responde como um celular.
function mockPhoneScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === PHONE_MEDIA_QUERY,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

type PanelOptions = Partial<
  Omit<StockMovementPanelProps, 'open' | 'onClose' | 'onSaved' | 'stock'>
>;

// Página mínima, como a de Estoque: a linha da Pilha, o card "Entradas do
// dia", o botão que abre o painel e o aviso depois de gravar. O painel usa
// o mesmo useStock da página.
function StockPageStub({
  options,
  onSaved,
  onClose,
}: {
  options: PanelOptions;
  onSaved?: StockMovementPanelProps['onSaved'];
  onClose?: () => void;
}) {
  const stock = useStock();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const pilha = stock.itemsByProductId.get('pilha');
  return (
    <>
      <p data-testid="row">
        {pilha
          ? `${pilha.currentStock} un ${getStockSituation(pilha)} ${
              pilha.lastEntry?.supplierName ?? ''
            } ${pilha.lastEntry?.invoiceNumber ?? ''}`
          : 'carregando'}
      </p>
      <p data-testid="today-entries">
        {stock.summary?.todayEntries.units ?? ''}
      </p>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir painel
      </button>
      <p role="status">{message}</p>
      <StockMovementPanel
        open={open}
        stock={stock}
        {...options}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
        onSaved={(saved) => {
          onSaved?.(saved);
          setMessage(saved.message);
        }}
      />
    </>
  );
}

async function openPanel(
  options: PanelOptions = {},
  callbacks: {
    onSaved?: StockMovementPanelProps['onSaved'];
    onClose?: () => void;
  } = {},
) {
  const user = userEvent.setup();
  const view = render(<StockPageStub options={options} {...callbacks} />);
  // A página só abre o painel depois de carregar, como pelos botões da
  // linha.
  await waitFor(() =>
    expect(screen.getByTestId('row')).not.toHaveTextContent('carregando'),
  );
  await user.click(screen.getByRole('button', { name: 'Abrir painel' }));
  const dialog = await screen.findByRole('dialog', {
    name: 'Nova Entrada & Movimentação',
  });
  // Os produtos do painel chegaram quando o campo some do "Carregando".
  await waitFor(() =>
    expect(
      within(dialog).queryByText('Carregando produtos...'),
    ).not.toBeInTheDocument(),
  );
  return { user, dialog, ...view };
}

function getResultText() {
  return screen.getByText(/^Estoque:/).textContent;
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window, 'print').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('StockMovementPanel — Repor e custos', () => {
  it('abre o "Repor" da Pilha AA na entrada, com +56 un. e a meta ideal atingida', async () => {
    backendWithoutStock();
    const { dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    expect(
      within(dialog).getByRole('tab', { name: 'Entrada por NF/Compra' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      within(dialog).getByRole('radio', { name: 'Compra com NF-e' }),
    ).toBeChecked();
    expect(
      within(dialog).getByRole('combobox', {
        name: 'Código de Barras (EAN) ou SKU',
      }),
    ).toHaveValue('7891033481023 - Pilha AA Alcalina 4un');
    expect(within(dialog).getByText('Item Selecionado')).toBeInTheDocument();
    expect(within(dialog).getByText('#EL-012')).toBeInTheDocument();
    expect(within(dialog).getByText('4 UN (CRÍTICO)')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Quantidade a Adicionar')).toHaveValue(
      '56',
    );
    expect(getResultText()).toBe('Estoque: 04 un + 56 un = 60 un');
    expect(
      within(dialog).getByText('Meta Ideal Atingida ✓'),
    ).toBeInTheDocument();
  });

  it('mostra o lote de R$ 459,20 e a margem de 48,4% com os preços do produto', async () => {
    backendWithoutStock();
    const { dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    expect(within(dialog).getByLabelText('Custo Unitário')).toHaveValue('8,20');
    expect(within(dialog).getByLabelText('Custo Total do Lote')).toHaveValue(
      '459,20',
    );
    expect(
      within(dialog).getByLabelText('Preço de Venda Sugerido'),
    ).toHaveValue('15,90');
    expect(within(dialog).getByText('48,4%')).toBeInTheDocument();
  });

  it('refaz o lote e a margem ao mudar a quantidade e os preços', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    await user.click(
      within(dialog).getByRole('button', { name: 'Aumentar quantidade' }),
    );
    expect(within(dialog).getByLabelText('Custo Total do Lote')).toHaveValue(
      '467,40',
    );
    const suggested = within(dialog).getByLabelText('Preço de Venda Sugerido');
    await user.clear(suggested);
    await user.type(suggested, '16,40');
    expect(within(dialog).getByText('50,0%')).toBeInTheDocument();
  });
});

describe('StockMovementPanel — gravação', () => {
  it('grava a entrada: a linha fica em 60 un. NORMAL com fornecedor e NF, e soma nas entradas do dia', async () => {
    backendWithoutStock();
    const onSaved = vi.fn();
    const { user, dialog, unmount } = await openPanel(
      { initialProductId: 'pilha', initialQuantity: 56 },
      { onSaved },
    );
    expect(screen.getByTestId('today-entries')).toHaveTextContent('84');
    // O fornecedor vem da última entrada do produto, como no Figma.
    expect(within(dialog).getByLabelText('Fornecedor')).toHaveDisplayValue(
      'Distrib. Elétrica',
    );

    await user.type(within(dialog).getByLabelText('Número da NF-e'), '004812');
    await user.keyboard('{F6}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId('row')).toHaveTextContent(
      '60 un normal Distrib. Elétrica 004812',
    );
    expect(screen.getByText('Entrada registrada')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('today-entries')).toHaveTextContent('140'),
    );
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Entrada registrada',
        movement: expect.objectContaining({
          productId: 'pilha',
          type: 'purchase',
          quantity: 56,
          date: getTodayKey(),
          supplierId: 'distrib-eletrica',
          invoiceNumber: '004812',
          unitCost: 820,
        }),
        item: expect.objectContaining({
          currentStock: 60,
          lastEntry: expect.objectContaining({
            supplierName: 'Distrib. Elétrica',
            invoiceNumber: '004812',
          }),
        }),
      }),
    );
    const [{ item }] = onSaved.mock.calls[0];
    // A data é gravada em UTC; compara pelo dia local, como a tela mostra.
    expect(getTodayKey(new Date(item.lastEntry.date))).toBe(getTodayKey());

    // Ao recarregar a página, a entrada continua lá.
    unmount();
    render(<StockPageStub options={{}} />);
    await waitFor(() =>
      expect(screen.getByTestId('row')).toHaveTextContent('60 un normal'),
    );
  });

  it('não grava sem a NF na compra e leva o foco ao campo', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    const invoice = within(dialog).getByLabelText('Número da NF-e');
    expect(invoice).toHaveFocus();
    expect(invoice).toHaveAccessibleDescription('Informe o número da NF-e.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });

  it('pede o produto e a quantidade antes de gravar', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel();

    await user.clear(within(dialog).getByLabelText('Quantidade a Adicionar'));
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    const code = within(dialog).getByRole('combobox', {
      name: 'Código de Barras (EAN) ou SKU',
    });
    expect(code).toHaveFocus();
    expect(code).toHaveAccessibleDescription(
      'Escolha o produto pelo código de barras, SKU ou nome.',
    );
    expect(
      within(dialog).getByLabelText('Quantidade a Adicionar'),
    ).toHaveAccessibleDescription(
      'Informe uma quantidade inteira maior que zero.',
    );
  });

  it('avisa no painel quando o servidor não responde, sem fechar', async () => {
    const fetchSpy = backendWithoutStock();
    const { user, dialog } = await openPanel({
      initialTab: 'adjustment',
      initialProductId: 'pilha',
    });
    fetchSpy.mockRejectedValue(new TypeError('Failed to fetch'));

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Não foi possível falar com o servidor',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('StockMovementPanel — ajuste e inventário', () => {
  it('tira 2 un. da Pilha AA no Ajuste manual e deixa 02 un.', async () => {
    backendWithoutStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialTab: 'adjustment', initialProductId: 'pilha' },
      { onSaved },
    );

    expect(
      within(dialog).getByRole('tab', { name: 'Ajuste Manual / Balanço' }),
    ).toHaveAttribute('aria-selected', 'true');
    const manual = within(dialog).getByRole('radio', { name: 'Ajuste manual' });
    expect(manual).toBeChecked();
    expect(manual).toHaveAccessibleDescription(
      'Adição ou baixa pontual do saldo atual.',
    );
    // Sem escolher, o ajuste tira, como antes do sentido existir.
    expect(
      within(dialog).getByRole('radio', { name: 'Retirar' }),
    ).toBeChecked();
    const quantity = within(dialog).getByLabelText('Quantidade a Remover');
    await user.clear(quantity);
    await user.type(quantity, '2');
    await user.type(within(dialog).getByLabelText(/Motivo/), 'Quebra');
    expect(getResultText()).toBe('Estoque: 04 un − 2 un = 02 un');

    // O Enter num campo confirma, como o "F6 / ↵" do botão.
    await user.keyboard('{Enter}');

    await waitFor(() =>
      expect(screen.getByTestId('row')).toHaveTextContent('2 un critical'),
    );
    expect(screen.getByText('Ajuste registrado')).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        movement: expect.objectContaining({
          type: 'adjustment',
          direction: 'out',
          quantity: 2,
          reason: 'Quebra',
          invoiceNumber: null,
        }),
      }),
    );
    // No ajuste a caixa das etiquetas vem desmarcada.
    expect(window.print).not.toHaveBeenCalled();
  });

  it('abre com 1 un. quando o "Repor" não tem nada a repor', async () => {
    backendWithoutStock();
    const { dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 0,
    });

    expect(within(dialog).getByLabelText('Quantidade a Adicionar')).toHaveValue(
      '1',
    );
  });

  it('não deixa o ajuste tirar mais do que o estoque', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({
      initialTab: 'adjustment',
      initialProductId: 'pilha',
    });

    const quantity = within(dialog).getByLabelText('Quantidade a Remover');
    await user.clear(quantity);
    await user.type(quantity, '5');
    expect(within(dialog).getByText('Maior que o estoque')).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    );

    expect(quantity).toHaveAccessibleDescription(
      'O ajuste não pode tirar mais do que o estoque atual (4 un).',
    );
    expect(localStorage.length).toBe(0);
  });

  it('abre o "Balanço" no Inventário Geral, com a quantidade contada', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({
      initialTab: 'adjustment',
      initialOperation: 'inventory',
      initialProductId: 'pilha',
    });

    expect(
      within(dialog).getByRole('radio', { name: 'Inventário (Balanço)' }),
    ).toBeChecked();
    // A contagem começa no que o sistema tem; a pessoa corrige.
    const counted = within(dialog).getByLabelText('Quantidade Contada');
    expect(counted).toHaveValue('4');
    expect(getResultText()).toBe('Estoque: 04 un → 04 un (sem diferença)');
    await user.clear(counted);
    await user.type(counted, '10');
    expect(getResultText()).toBe('Estoque: 04 un → 10 un (+6 un)');
    expect(within(dialog).getByLabelText('Custo da Diferença')).toHaveValue(
      '49,20',
    );
  });

  it('troca a aba junto com a operação, também pelas setas', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({ initialProductId: 'pilha' });

    await user.click(
      within(dialog).getByRole('tab', { name: 'Ajuste Manual / Balanço' }),
    );
    expect(
      within(dialog).getByRole('radio', { name: 'Ajuste manual' }),
    ).toBeChecked();
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('tab', { name: 'Entrada por NF/Compra' }),
    );
    await user.click(
      within(dialog).getByRole('radio', { name: 'Compra com NF-e' }),
    );
    await user.keyboard('{ArrowRight}');
    expect(
      within(dialog).getByRole('radio', { name: 'Devolução' }),
    ).toBeChecked();
    expect(within(dialog).queryByLabelText('Número da NF-e')).toBeNull();

    // "Ajuste / Quebra" da grade da entrada leva à aba de ajuste, e o foco
    // segue para a natureza escolhida.
    await user.keyboard('{ArrowRight}');
    expect(
      within(dialog).getByRole('tab', { name: 'Ajuste Manual / Balanço' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      within(dialog).getByRole('radio', { name: 'Ajuste manual' }),
    ).toHaveFocus();
  });
});

describe('StockMovementPanel — quebra, sentido e devolução (#180)', () => {
  it('registra a quebra de 2 un. como tipo próprio, com o custo da perda', async () => {
    backendWithoutStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialTab: 'adjustment', initialProductId: 'pilha' },
      { onSaved },
    );

    await user.click(
      within(dialog).getByRole('radio', { name: 'Quebra / Avaria' }),
    );
    // A quebra só tira: não há sentido a escolher.
    expect(
      within(dialog).queryByRole('radio', { name: 'Adicionar' }),
    ).toBeNull();
    const quantity = within(dialog).getByLabelText('Quantidade a Remover');
    await user.clear(quantity);
    await user.type(quantity, '2');
    expect(getResultText()).toBe('Estoque: 04 un − 2 un = 02 un');
    expect(within(dialog).getByLabelText('Custo da Perda')).toHaveValue(
      '16,40',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    );

    await waitFor(() =>
      expect(screen.getByTestId('row')).toHaveTextContent('2 un critical'),
    );
    expect(screen.getByText('Quebra registrada')).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        movement: expect.objectContaining({
          type: 'breakage',
          direction: null,
          quantity: 2,
          unitCost: 820,
        }),
      }),
    );
  });

  it('não deixa a quebra tirar mais do que o estoque', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({
      initialTab: 'adjustment',
      initialProductId: 'pilha',
    });

    await user.click(
      within(dialog).getByRole('radio', { name: 'Quebra / Avaria' }),
    );
    const quantity = within(dialog).getByLabelText('Quantidade a Remover');
    await user.clear(quantity);
    await user.type(quantity, '5');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    );

    expect(quantity).toHaveAccessibleDescription(
      'A quebra não pode tirar mais do que o estoque atual (4 un).',
    );
    expect(localStorage.length).toBe(0);
  });

  it('o ajuste manual também soma, com "Adicionar"', async () => {
    backendWithoutStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialTab: 'adjustment', initialProductId: 'pilha' },
      { onSaved },
    );

    await user.click(within(dialog).getByRole('radio', { name: 'Adicionar' }));
    const quantity = within(dialog).getByLabelText('Quantidade a Adicionar');
    await user.clear(quantity);
    await user.type(quantity, '6');
    expect(getResultText()).toBe('Estoque: 04 un + 6 un = 10 un');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    );

    await waitFor(() =>
      expect(screen.getByTestId('row')).toHaveTextContent('10 un critical'),
    );
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        movement: expect.objectContaining({
          type: 'adjustment',
          direction: 'in',
          quantity: 6,
        }),
      }),
    );
  });

  it('a devolução para o fornecedor tira do estoque', async () => {
    backendWithoutStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha' },
      { onSaved },
    );

    await user.click(within(dialog).getByRole('radio', { name: 'Devolução' }));
    expect(
      within(dialog).getByRole('radio', { name: 'Devolução de cliente' }),
    ).toBeChecked();
    await user.click(
      within(dialog).getByRole('radio', { name: 'Devolução para fornecedor' }),
    );
    const quantity = within(dialog).getByLabelText('Quantidade a Remover');
    await user.clear(quantity);
    await user.type(quantity, '5');
    expect(within(dialog).getByText('Maior que o estoque')).toBeInTheDocument();
    await user.clear(quantity);
    await user.type(quantity, '1');
    expect(getResultText()).toBe('Estoque: 04 un − 1 un = 03 un');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() =>
      expect(screen.getByTestId('row')).toHaveTextContent('3 un critical'),
    );
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        movement: expect.objectContaining({ type: 'return', direction: 'out' }),
      }),
    );
  });
});

describe('StockMovementPanel — produto pelo código', () => {
  it('avisa "Produto não encontrado" para um código que não existe', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel();

    const code = within(dialog).getByRole('combobox', {
      name: 'Código de Barras (EAN) ou SKU',
    });
    // Sem produto, o foco já está no código, pronto para o leitor.
    expect(code).toHaveFocus();
    await user.keyboard('0000000000000{Enter}');

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Produto não encontrado',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('escolhe pela leitura do EAN e segue para a quantidade', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel();

    await user.keyboard('7891033481023{Enter}');

    expect(within(dialog).getByText('4 UN (CRÍTICO)')).toBeInTheDocument();
    expect(
      within(dialog).getByLabelText('Quantidade a Adicionar'),
    ).toHaveFocus();
    expect(getResultText()).toBe('Estoque: 04 un + 1 un = 05 un');
    expect(
      within(dialog).getByText('Ainda abaixo do mínimo'),
    ).toBeInTheDocument();
  });

  it('sugere pelo nome e escolhe com as setas e o Enter', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel();

    await user.keyboard('caixinha');
    expect(
      within(dialog).getByRole('option', { name: /Caixinha de Som BT/ }),
    ).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{Enter}');

    expect(
      within(dialog).getByRole('combobox', {
        name: 'Código de Barras (EAN) ou SKU',
      }),
    ).toHaveValue('7893322119011 - Caixinha de Som BT');
    expect(within(dialog).getByText('12 UN (ATENÇÃO)')).toBeInTheDocument();
  });

  it('volta ao código com L e com F2', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({ initialProductId: 'pilha' });
    const code = within(dialog).getByRole('combobox', {
      name: 'Código de Barras (EAN) ou SKU',
    });

    await user.click(within(dialog).getByRole('radio', { name: 'Devolução' }));
    await user.keyboard('l');
    expect(code).toHaveFocus();

    await user.click(within(dialog).getByLabelText('Custo Unitário'));
    await user.keyboard('{F2}');
    expect(code).toHaveFocus();
  });
});

describe('StockMovementPanel — fechar e descartar', () => {
  it('pergunta antes de descartar quando há dados, e o Esc fica no painel', async () => {
    backendWithoutStock();
    const onClose = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha' },
      { onClose },
    );
    const invoice = within(dialog).getByLabelText('Número da NF-e');
    await user.type(invoice, '4812');

    await user.keyboard('{Escape}');
    const question = screen.getByRole('alertdialog', {
      name: 'Descartar a movimentação?',
    });
    expect(question).toHaveAccessibleDescription(
      'Os dados preenchidos no painel serão perdidos. O estoque continua como estava.',
    );

    await user.click(
      within(question).getByRole('button', { name: 'Continuar editando' }),
    );
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(invoice).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('fecha direto sem dados e devolve o foco a quem abriu', async () => {
    backendWithoutStock();
    const { user } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });
    // Com o produto já escolhido, o foco fica no painel.
    expect(screen.getByRole('dialog')).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir painel' })).toHaveFocus();
  });

  it('fecha a lista de sugestões no primeiro Esc, sem fechar o painel', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel();
    await user.keyboard('pilha');
    expect(within(dialog).getByRole('listbox', { hidden: true })).toBeVisible();

    await user.keyboard('{Escape}');

    expect(
      within(dialog).getByRole('listbox', { hidden: true }),
    ).not.toBeVisible();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('StockMovementPanel — etiquetas e celular', () => {
  it('manda imprimir a etiqueta do produto depois de gravar, com a caixa marcada', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });
    expect(
      within(dialog).getByRole('checkbox', {
        name: 'Imprimir etiquetas térmicas de gôndola/balcão após salvar',
      }),
    ).toBeChecked();

    await user.type(within(dialog).getByLabelText('Número da NF-e'), '4812');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
    // A folha é a LabelSheet de Produtos & Preços, a mesma etiqueta das duas
    // telas.
    const sheet = screen.getByRole('region', {
      name: 'Etiquetas para impressão',
    });
    const label = within(sheet).getByRole('article', {
      name: 'Pilha AA Alcalina 4un',
    });
    expect(label).toHaveTextContent('R$ 15,90');
    expect(label).toHaveTextContent('#EL-012');
    expect(label).toHaveTextContent('EAN 7891033481023');

    // Fechada a janela de impressão, a folha sai da página.
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(
      screen.queryByRole('region', { name: 'Etiquetas para impressão' }),
    ).not.toBeInTheDocument();
  });

  it('não imprime com a caixa desmarcada', async () => {
    backendWithoutStock();
    const { user, dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    await user.click(within(dialog).getByRole('checkbox'));
    await user.type(within(dialog).getByLabelText('Número da NF-e'), '4812');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.print).not.toHaveBeenCalled();
  });

  it('no celular, abre com o foco no painel e o rodapé com os botões', async () => {
    mockPhoneScreen();
    backendWithoutStock();
    const { dialog } = await openPanel({ initialProductId: 'pilha' });

    expect(dialog).toHaveFocus();
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    ).toBeInTheDocument();
  });
});

describe('StockMovementPanel — sem o estoque da página', () => {
  it('carrega o estoque sozinho e entrega o item gravado no onSaved', async () => {
    backendWithoutStock();
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(
      <StockMovementPanel
        open
        initialTab="adjustment"
        initialProductId="pilha"
        onClose={() => {}}
        onSaved={onSaved}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('4 UN (CRÍTICO)');

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    );

    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({
          item: expect.objectContaining({ currentStock: 3 }),
          message: 'Ajuste registrado',
        }),
      ),
    );
  });
});
