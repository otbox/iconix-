import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStock } from '../../../application/stock/useStock.js';
import type { Product } from '../../../domain/product/product.types.js';
import { getStockSituation } from '../../../domain/stock/stockRules.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { PHONE_MEDIA_QUERY } from '../../hooks/useMediaQuery.js';
import { createStockBackend } from '../../pages/StockPage/stockTestBackend.js';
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
    subcategoryId: null,
    subcategory: null,
    basePrice: 2190,
    pixDiscountPercent: 9.13,
    pixDiscountAmount: 200,
    pixPrice: 1990,
    costPrice: 1000,
    minStock: 0,
    description: null,
    imageUrl: 'http://localhost:9000/foto.jpg',
    code: 'K7P2Q',
    barcode: null,
    imageKey: 'foto.jpg',
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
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
  code: 'EL-012',
  barcode: '7891033481023',
  basePrice: 1749,
  pixDiscountPercent: 9.09,
  pixDiscountAmount: 159,
  pixPrice: 1590,
  costPrice: 820,
  minStock: 0,
});
const CAIXINHA = makeProduct({
  id: 'caixinha',
  name: 'Caixinha de Som BT',
  code: 'EL-890',
  barcode: '7893322119011',
  basePrice: 10989,
  pixDiscountPercent: 9.09,
  pixDiscountAmount: 999,
  pixPrice: 9990,
  costPrice: 5500,
  minStock: 0,
});

// Backend falso: o cadastro de produtos e o estoque (com estado em memória,
// como o servidor).
function backendWithStock(products: Product[] = [PILHA, CAIXINHA]) {
  const stock = createStockBackend(products);
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      if (method === 'GET' && path === '/api/v1/products') {
        return Response.json(products);
      }
      return (
        stock.answer(method, path, init?.body) ??
        Response.json(
          { statusCode: 404, message: `Cannot ${method} ${path}` },
          { status: 404 },
        )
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

// O valor de um item do resumo de preços ("Preço no Pix", "Lucro no Pix"...).
function summaryOf(dialog: HTMLElement, term: string) {
  return within(dialog).getByText(term).nextElementSibling as HTMLElement;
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
    backendWithStock();
    const { dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    expect(within(dialog).getByRole('radio', { name: 'Compra' })).toBeChecked();
    expect(
      within(dialog).getByRole('combobox', {
        name: 'Código de Barras (EAN) ou Código Interno',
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

  it('mostra o lote de R$ 459,20 e a precificação do produto: cartão, markup e Pix', async () => {
    backendWithStock();
    const { dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    expect(within(dialog).getByLabelText('Custo Unitário')).toHaveValue('8,20');
    expect(within(dialog).getByLabelText('Custo Total do Lote')).toHaveValue(
      '459,20',
    );
    expect(within(dialog).getByLabelText(/Preço no cartão/)).toHaveValue(
      '17,49',
    );
    // Markup = lucro sobre o custo: (17,49 − 8,20) ÷ 8,20.
    expect(within(dialog).getByLabelText('Markup')).toHaveValue('113,29');
    // O produto tem desconto no Pix: o preço Pix e o lucro saem dele.
    expect(
      within(dialog).getByLabelText('Aplicar desconto no Pix'),
    ).toBeChecked();
    expect(within(dialog).getByLabelText(/Desconto \(%\)/)).toHaveValue('9,09');
    expect(summaryOf(dialog, 'Preço no Pix')).toHaveTextContent(/R\$.15,90/);
    expect(summaryOf(dialog, 'Desconto')).toHaveTextContent(/R\$.1,59/);
    expect(summaryOf(dialog, 'Lucro no Pix')).toHaveTextContent(/R\$.7,70/);
    expect(
      within(dialog).queryByText(/Preços de venda mudam em Produtos/),
    ).not.toBeInTheDocument();
  });

  it('refaz o lote e o markup ao mudar a quantidade e o custo, sem mexer no preço', async () => {
    backendWithStock();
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
    const cost = within(dialog).getByLabelText('Custo Unitário');
    await user.clear(cost);
    await user.type(cost, '7,95');
    // O preço manda: com o custo menor, o markup sobe e o preço fica.
    expect(within(dialog).getByLabelText('Markup')).toHaveValue('120');
    expect(within(dialog).getByLabelText(/Preço no cartão/)).toHaveValue(
      '17,49',
    );
    expect(summaryOf(dialog, 'Lucro no Pix')).toHaveTextContent(/R\$.7,95/);
  });

  it('informando o markup, a compra calcula o preço no cartão e o Pix', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    const markup = within(dialog).getByLabelText('Markup');
    await user.clear(markup);
    await user.type(markup, '100');

    // 8,20 com 100% de markup: 16,40 no cartão; com 9,09%, o Pix é 14,91.
    expect(within(dialog).getByLabelText(/Preço no cartão/)).toHaveValue(
      '16,40',
    );
    expect(summaryOf(dialog, 'Preço no Pix')).toHaveTextContent(/R\$.14,91/);
  });

  it('fora da compra, mostra a precificação do produto sem deixar mudá-la', async () => {
    backendWithStock();
    const { dialog } = await openPanel({
      initialOperation: 'adjustment',
      initialProductId: 'pilha',
    });

    expect(within(dialog).getByLabelText(/Preço no cartão/)).toHaveAttribute(
      'readonly',
    );
    expect(within(dialog).getByLabelText('Markup')).toHaveAttribute('readonly');
    expect(
      within(dialog).getByLabelText('Aplicar desconto no Pix'),
    ).toBeDisabled();
    expect(summaryOf(dialog, 'Preço no Pix')).toHaveTextContent(/R\$.15,90/);
    // No ajuste (saída), o custo é o do produto e não se edita.
    const cost = within(dialog).getByLabelText('Custo Unitário');
    expect(cost).toHaveValue('8,20');
    expect(cost).toHaveAttribute('readonly');
  });

  it('na devolução, o custo da movimentação segue editável', async () => {
    backendWithStock();
    const { dialog } = await openPanel({
      initialOperation: 'return',
      initialProductId: 'pilha',
    });

    expect(within(dialog).getByLabelText('Custo Unitário')).not.toHaveAttribute(
      'readonly',
    );
  });

  it('o que foi digitado na compra não fica na tela do ajuste', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel({ initialProductId: 'pilha' });

    const cost = within(dialog).getByLabelText('Custo Unitário');
    await user.clear(cost);
    await user.type(cost, '9,90');
    const price = within(dialog).getByLabelText(/Preço no cartão/);
    await user.clear(price);
    await user.type(price, '20,90');
    await user.click(
      within(dialog).getByRole('radio', { name: 'Ajuste manual' }),
    );

    expect(within(dialog).getByLabelText('Custo Unitário')).toHaveValue('8,20');
    expect(within(dialog).getByLabelText(/Preço no cartão/)).toHaveValue(
      '17,49',
    );
  });
});

describe('StockMovementPanel — precificar na compra', () => {
  it('grava o preço base e o desconto novos junto com a entrada', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha', initialQuantity: 56 },
      { onSaved },
    );

    const cost = within(dialog).getByLabelText('Custo Unitário');
    await user.clear(cost);
    await user.type(cost, '9,90');
    const price = within(dialog).getByLabelText(/Preço no cartão/);
    await user.clear(price);
    await user.type(price, '20,90');
    const discount = within(dialog).getByLabelText(/Desconto \(%\)/);
    await user.clear(discount);
    await user.type(discount, '5');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onSaved.mock.calls[0][0].movement).toMatchObject({
      type: 'purchase',
      unitCost: 990,
      basePrice: 2090,
      pixDiscountPercent: 5,
    });
  });

  it('só manda o que mudou: sem mexer no preço, a entrada não reprecifica', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha', initialQuantity: 56 },
      { onSaved },
    );

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const { movement } = onSaved.mock.calls[0][0];
    expect(movement).not.toHaveProperty('basePrice');
    expect(movement).not.toHaveProperty('pixDiscountPercent');
  });

  it('desligar o desconto no Pix manda desconto zero', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha', initialQuantity: 56 },
      { onSaved },
    );

    await user.click(within(dialog).getByLabelText('Aplicar desconto no Pix'));
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onSaved.mock.calls[0][0].movement).toMatchObject({
      pixDiscountPercent: 0,
    });
  });

  it('não grava com desconto ligado e vazio, e leva o foco ao campo', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });

    await user.clear(within(dialog).getByLabelText(/Desconto \(%\)/));
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    const discount = within(dialog).getByLabelText(/Desconto \(%\)/);
    expect(discount).toHaveFocus();
    expect(discount).toHaveAccessibleDescription(
      'Informe o desconto do Pix em porcentagem, como 5 ou 7,5',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });
});

describe('StockMovementPanel — gravação', () => {
  it('grava a entrada: a linha fica em 60 un. NORMAL com fornecedor e NF, e soma nas entradas do dia', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const { user, dialog, unmount } = await openPanel(
      { initialProductId: 'pilha', initialQuantity: 56 },
      { onSaved },
    );
    // Nenhuma entrada registrada hoje no backend.
    await waitFor(() =>
      expect(screen.getByTestId('today-entries')).toHaveTextContent('0'),
    );
    // O fornecedor vem da última entrada do produto, como no Figma, e é
    // texto livre (#258).
    expect(
      within(dialog).getByLabelText('Fornecedor (opcional)'),
    ).toHaveDisplayValue('Distrib. Elétrica');

    await user.type(
      within(dialog).getByLabelText('Número da NF-e (opcional)'),
      '004812',
    );
    await user.keyboard('{F6}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId('row')).toHaveTextContent(
      '60 un normal Distrib. Elétrica 004812',
    );
    expect(screen.getByText('Entrada registrada')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('today-entries')).toHaveTextContent('56'),
    );
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Entrada registrada',
        movement: expect.objectContaining({
          productId: 'pilha',
          type: 'purchase',
          quantity: 56,
          date: getTodayKey(),
          supplierName: 'Distrib. Elétrica',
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

  it('grava a compra sem NF: a NF-e é opcional', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha', initialQuantity: 56 },
      { onSaved },
    );

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Entrada registrada')).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        movement: expect.objectContaining({
          type: 'purchase',
          quantity: 56,
          invoiceNumber: null,
        }),
        item: expect.objectContaining({ currentStock: 60 }),
      }),
    );
  });

  it('pede o produto e a quantidade antes de gravar', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel();

    await user.clear(within(dialog).getByLabelText('Quantidade a Adicionar'));
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    const code = within(dialog).getByRole('combobox', {
      name: 'Código de Barras (EAN) ou Código Interno',
    });
    expect(code).toHaveFocus();
    expect(code).toHaveAccessibleDescription(
      'Escolha o produto pelo código de barras, código interno ou nome.',
    );
    expect(
      within(dialog).getByLabelText('Quantidade a Adicionar'),
    ).toHaveAccessibleDescription(
      'Informe uma quantidade inteira maior que zero.',
    );
  });

  it('avisa no painel quando o servidor não responde, sem fechar', async () => {
    const fetchSpy = backendWithStock();
    const { user, dialog } = await openPanel({
      initialOperation: 'adjustment',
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

describe('StockMovementPanel — ajuste', () => {
  it('tira 2 un. da Pilha AA no Ajuste / Quebra e deixa 02 un.', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialOperation: 'adjustment', initialProductId: 'pilha' },
      { onSaved },
    );

    expect(
      within(dialog).getByRole('radio', { name: 'Ajuste manual' }),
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
          quantity: 2,
          reason: 'Quebra',
          invoiceNumber: null,
        }),
      }),
    );
  });

  it('registra a quebra como tipo próprio, que tira do estoque (#180)', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialOperation: 'breakage', initialProductId: 'pilha' },
      { onSaved },
    );

    const quantity = within(dialog).getByLabelText('Quantidade a Remover');
    await user.clear(quantity);
    await user.type(quantity, '2');
    expect(getResultText()).toBe('Estoque: 04 un − 2 un = 02 un');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Quebra' }),
    );

    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({
          movement: expect.objectContaining({ type: 'breakage', quantity: 2 }),
          message: 'Quebra registrada',
        }),
      ),
    );
  });

  it('o ajuste manual também soma, com "Somar" (#180)', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialOperation: 'adjustment', initialProductId: 'pilha' },
      { onSaved },
    );

    await user.click(within(dialog).getByRole('radio', { name: 'Somar' }));
    const quantity = within(dialog).getByLabelText('Quantidade a Adicionar');
    await user.clear(quantity);
    await user.type(quantity, '3');
    expect(getResultText()).toBe('Estoque: 04 un + 3 un = 07 un');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    );

    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({
          movement: expect.objectContaining({
            type: 'adjustment',
            direction: 'in',
            quantity: 3,
          }),
        }),
      ),
    );
  });

  it('não deixa a devolução ao fornecedor tirar mais do que o estoque', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel({
      initialOperation: 'supplier_return',
      initialProductId: 'pilha',
    });

    const quantity = within(dialog).getByLabelText('Quantidade a Remover');
    await user.clear(quantity);
    await user.type(quantity, '5');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Devolução' }),
    );

    expect(quantity).toHaveAccessibleDescription(
      'A devolução ao fornecedor não pode tirar mais do que o estoque atual (4 un).',
    );
  });

  it('abre com 1 un. quando o "Repor" não tem nada a repor', async () => {
    backendWithStock();
    const { dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 0,
    });

    expect(within(dialog).getByLabelText('Quantidade a Adicionar')).toHaveValue(
      '1',
    );
  });

  it('não deixa o ajuste tirar mais do que o estoque', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel({
      initialOperation: 'adjustment',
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

  it('o Tipo de Operação é o único seletor: sem abas, e troca o botão e os campos', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel({ initialProductId: 'pilha' });

    expect(within(dialog).queryByRole('tablist')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('tab')).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('radio', { name: 'Ajuste manual' }),
    );
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar Ajuste' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByLabelText('Quantidade a Remover'),
    ).toBeInTheDocument();

    // O inventário não é mais um tipo de operação do painel.
    expect(
      within(dialog).queryByRole('radio', { name: 'Inventário Geral' }),
    ).not.toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('radio', { name: 'Devolução de cliente' }),
    );
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar Devolução' }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Número da NF-e')).toBeNull();

    // As setas andam pelos tipos, como em qualquer grupo de rádios.
    await user.keyboard('{ArrowRight}');
    expect(
      within(dialog).getByRole('radio', { name: 'Devolução p/ fornecedor' }),
    ).toBeChecked();
  });
});

describe('StockMovementPanel — produto pelo código', () => {
  it('avisa "Produto não encontrado" para um código que não existe', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel();

    const code = within(dialog).getByRole('combobox', {
      name: 'Código de Barras (EAN) ou Código Interno',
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
    backendWithStock();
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
    backendWithStock();
    const { user, dialog } = await openPanel();

    await user.keyboard('caixinha');
    expect(
      within(dialog).getByRole('option', { name: /Caixinha de Som BT/ }),
    ).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{Enter}');

    expect(
      within(dialog).getByRole('combobox', {
        name: 'Código de Barras (EAN) ou Código Interno',
      }),
    ).toHaveValue('7893322119011 - Caixinha de Som BT');
    expect(within(dialog).getByText('12 UN (ATENÇÃO)')).toBeInTheDocument();
  });

  it('volta ao código com L e com F2', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel({ initialProductId: 'pilha' });
    const code = within(dialog).getByRole('combobox', {
      name: 'Código de Barras (EAN) ou Código Interno',
    });

    await user.click(
      within(dialog).getByRole('radio', { name: 'Devolução de cliente' }),
    );
    await user.keyboard('l');
    expect(code).toHaveFocus();

    await user.click(within(dialog).getByLabelText('Custo Unitário'));
    await user.keyboard('{F2}');
    expect(code).toHaveFocus();
  });
});

describe('StockMovementPanel — fechar e descartar', () => {
  it('pergunta antes de descartar quando há dados, e o Esc fica no painel', async () => {
    backendWithStock();
    const onClose = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha' },
      { onClose },
    );
    const invoice = within(dialog).getByLabelText('Número da NF-e (opcional)');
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
    backendWithStock();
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
    backendWithStock();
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
  it('não oferece nem imprime etiquetas ao gravar', async () => {
    backendWithStock();
    const { user, dialog } = await openPanel({
      initialProductId: 'pilha',
      initialQuantity: 56,
    });
    expect(
      within(dialog).queryByRole('checkbox', { name: /etiquetas/i }),
    ).not.toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.print).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('region', { name: 'Etiquetas para impressão' }),
    ).not.toBeInTheDocument();
  });

  it('no celular, abre com o foco no painel e o rodapé com os botões', async () => {
    mockPhoneScreen();
    backendWithStock();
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

describe('StockMovementPanel — fornecedor do produto (#299)', () => {
  // A Pilha ligada a um fornecedor cadastrado.
  const PILHA_COM_FORNECEDOR: Product = {
    ...PILHA,
    supplierId: 'sup-1',
    supplierName: 'Eletro Atacado',
  };

  it('a compra abre com o fornecedor do produto e grava ligada a ele', async () => {
    backendWithStock([PILHA_COM_FORNECEDOR, CAIXINHA]);
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha', initialQuantity: 5 },
      { onSaved },
    );
    // O do produto vale mais que o da última entrada (Distrib. Elétrica).
    expect(
      within(dialog).getByLabelText('Fornecedor (opcional)'),
    ).toHaveDisplayValue('Eletro Atacado');

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onSaved.mock.calls[0][0].movement).toEqual(
      expect.objectContaining({
        supplierName: 'Eletro Atacado',
        supplierId: 'sup-1',
      }),
    );
    // A movimentação gravada traz o fornecedor (coluna Última entrada).
    expect(screen.getByTestId('row')).toHaveTextContent('Eletro Atacado');
  });

  it('o texto livre continua valendo: outro fornecedor digitado sai sem o id', async () => {
    backendWithStock([PILHA_COM_FORNECEDOR, CAIXINHA]);
    const onSaved = vi.fn();
    const { user, dialog } = await openPanel(
      { initialProductId: 'pilha', initialQuantity: 5 },
      { onSaved },
    );
    const supplier = within(dialog).getByLabelText('Fornecedor (opcional)');
    await user.clear(supplier);
    await user.type(supplier, 'Feira do Centro');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar Entrada' }),
    );

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const { movement } = onSaved.mock.calls[0][0];
    expect(movement.supplierName).toBe('Feira do Centro');
    expect(movement).not.toHaveProperty('supplierId');
  });
});

describe('StockMovementPanel — sem o estoque da página', () => {
  it('carrega o estoque sozinho e entrega o item gravado no onSaved', async () => {
    backendWithStock();
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(
      <StockMovementPanel
        open
        initialOperation="adjustment"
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
