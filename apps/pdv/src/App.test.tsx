import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.js';
import type { StockRuleMode } from './domain/sale/stockRule.js';
import { LAYOUT_OPTIONS } from './presentation/layoutOptions.js';

// O modo da regra de estoque é uma constante (decisão do PO, padrão "avisar").
// Aqui cada teste pode escolher outro modo.
const stockRule = vi.hoisted(() => ({ mode: 'warn' as StockRuleMode }));
vi.mock('./domain/sale/stockRule.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./domain/sale/stockRule.js')>()),
  get STOCK_RULE_MODE() {
    return stockRule.mode;
  },
}));

// As opções da versão simplificada (US-16) também são constantes; cada teste
// que muda uma volta ao padrão no fim.
const DEFAULT_LAYOUT_OPTIONS = { ...LAYOUT_OPTIONS };

afterEach(() => {
  stockRule.mode = 'warn';
  Object.assign(LAYOUT_OPTIONS, DEFAULT_LAYOUT_OPTIONS);
});

type StoredSale = {
  id: string;
  items: string;
  total: number;
  synced: boolean;
  createdAt: string;
};

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

// Produto do backend com o nome de um exemplo do Figma: ganha o detalhe do
// exemplo, mas o id, o código, o EAN e o preço (R$ 16,90, mudado no ERP)
// são os reais.
const BACKEND_PILHA: {
  id: string;
  code: string;
  barcode: string | null;
  name: string;
  category: string;
  cashPrice: number;
  imageUrl: string;
  stockQuantity: number;
} = {
  id: '8d0c3f5e-6a1b-4c2d-9e3f-0a1b2c3d4e5f',
  code: 'EL-012',
  barcode: '7891033481023',
  name: 'Pilha AA Alcalina 4un',
  category: 'Eletrônicos',
  cashPrice: 1690,
  imageUrl: 'https://cdn.exemplo/pilha.png',
  stockQuantity: 0,
};

// Outro produto do backend com nome do Figma, para a leitura seguinte.
const BACKEND_MOUSE_PAD = {
  id: '8d0c3f5e-6a1b-4c2d-9e3f-0a1b2c3d4e60',
  code: 'AC-304',
  barcode: '7896655443210',
  name: 'Mouse Pad Ergonômico',
  category: 'Acessórios',
  cashPrice: 2490,
  imageUrl: 'https://cdn.exemplo/mouse-pad.png',
  stockQuantity: 5,
};

type BackendProduct = typeof BACKEND_PILHA;

type MockOptions = {
  /** pdv-local-api no ar. */
  online?: boolean;
  /** Backend principal no ar (pode mudar durante o teste). */
  backendOnline?: boolean;
  stockWarnings?: unknown[];
  /** Produtos do GET /api/v1/products; o POST /api/v1/sales baixa o estoque. */
  backendProducts?: BackendProduct[];
  /** O GET /api/v1/products só responde depois desta promessa. */
  productsGate?: Promise<void>;
};

/**
 * pdv-local-api de mentira (POST /sales guarda, GET /sales lista) e backend
 * principal em /backend (GET /api/v1/products e POST /api/v1/sales).
 * Por padrão o backend está fora do ar: o caixa usa os produtos de exemplo.
 */
function mockLocalApi({
  online = true,
  backendOnline = false,
  stockWarnings = [],
  backendProducts = [BACKEND_PILHA],
  productsGate,
}: MockOptions = {}) {
  const sales: StoredSale[] = [];
  const backend = { online: backendOnline };
  const products = backendProducts.map((product) => ({ ...product }));
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith('/backend/')) {
      if (!backend.online) throw new TypeError('Failed to fetch');
      if (url === '/backend/api/v1/products') {
        await productsGate;
        return jsonResponse(products.map((product) => ({ ...product })));
      }
      if (url === '/backend/api/v1/sales' && init?.method === 'POST') {
        const body = JSON.parse(init.body as string);
        for (const item of body.items) {
          const product = products.find(({ id }) => id === item.productId);
          if (product) product.stockQuantity -= item.quantity;
        }
        return jsonResponse({ id: body.id, stockWarnings }, 201);
      }
      return jsonResponse({ message: 'Not Found' }, 404);
    }
    if (!online) throw new TypeError('Failed to fetch');
    if (url.endsWith('/sales') && init?.method === 'POST') {
      const body = JSON.parse(init.body as string);
      const sale: StoredSale = {
        id: `uuid-${sales.length + 1}`,
        items: body.items,
        total: body.total,
        synced: false,
        createdAt: new Date().toISOString(),
      };
      sales.unshift(sale);
      return jsonResponse(sale, 201);
    }
    if (url.endsWith('/sales')) return jsonResponse(sales);
    return jsonResponse({ message: 'Not Found' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, sales, backend, products };
}

type FetchMock = ReturnType<typeof mockLocalApi>['fetchMock'];

function productLoads(fetchMock: FetchMock) {
  return fetchMock.mock.calls.filter(
    ([url]) => url === '/backend/api/v1/products',
  ).length;
}

/** Espera o caixa carregar os produtos do backend (a n-ésima vez). */
async function waitForProducts(fetchMock: FetchMock, times = 1) {
  await waitFor(() =>
    expect(productLoads(fetchMock)).toBeGreaterThanOrEqual(times),
  );
}

function renderApp() {
  const user = userEvent.setup();
  render(<App />);
  return { user, main: screen.getByRole('main') };
}

function searchBox() {
  return screen.getByRole('combobox', {
    name: 'Buscar item por nome, código ou código de barras',
  });
}

function cartList() {
  return screen.getByRole('list', { name: 'Itens na sacola' });
}

type User = ReturnType<typeof userEvent.setup>;

/**
 * O leitor de código de barras "digita" o EAN e aperta Enter onde estiver o
 * foco, sem clicar na busca. Colar o código simula isso com um evento só,
 * em vez de uma renderização por dígito.
 */
async function scan(user: User, barcode: string) {
  await user.paste(barcode);
  await user.keyboard('{Enter}');
}

// A venda do Figma: Tricô, 2 Cafés, Caixinha, 2 Pilhas e Mouse Pad.
async function addFigmaSale(user: User) {
  for (const barcode of [
    '7894321908221',
    '7898877112040',
    '7898877112040',
    '7893322119011',
    '7891033481023',
    '7891033481023',
    '7896655443210',
  ]) {
    await scan(user, barcode);
  }
}

async function pay(user: User, { received = '', discount = '' }) {
  const dialog = screen.getByRole('dialog', { name: 'Pagamento' });
  if (received) {
    // O recebido abre preenchido com o total: troca pelo valor do cliente.
    const input = within(dialog).getByLabelText('Valor recebido (R$)');
    await user.clear(input);
    await user.type(input, received);
  }
  if (discount) {
    await user.type(
      within(dialog).getByLabelText('Desconto em R$ (opcional)'),
      discount,
    );
  }
  return dialog;
}

describe('Caixa PDV', () => {
  it('mostra a moldura do Figma no lugar do modelo do Tauri', async () => {
    mockLocalApi();
    renderApp();

    expect(screen.queryByText(/Welcome to Tauri/)).not.toBeInTheDocument();
    expect(screen.getByText('Loja ES')).toBeInTheDocument();
    expect(screen.getByText('TERMINAL #01')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Caixa PDV' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.getByRole('heading', { name: 'Atalhos rápidos' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Loja Principal - Centro')).toBeInTheDocument();
    expect(screen.getByText('Operador Carlos')).toBeInTheDocument();
    expect(await screen.findByText('0 pendentes')).toBeInTheDocument();
    expect(searchBox()).toHaveFocus();
  });

  it('versão simplificada: menu só com o caixa, sem turno, matrícula nem F8', async () => {
    mockLocalApi();
    renderApp();
    await screen.findByText('0 pendentes');

    const menu = screen.getByRole('navigation', { name: 'Menu do caixa' });
    expect(
      within(menu)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Caixa PDV']);
    expect(screen.queryByText('Caixa Aberto')).not.toBeInTheDocument();
    expect(screen.queryByText('Turno 01')).not.toBeInTheDocument();
    expect(screen.queryByText(/Matrícula/)).not.toBeInTheDocument();

    const shortcuts = screen.getByRole('region', { name: 'Atalhos rápidos' });
    expect(
      within(shortcuts)
        .getAllByRole('listitem')
        .map((item) => item.firstChild?.textContent),
    ).toEqual(['F2 Buscar Item', 'F4 Finalizar Venda', 'ESC Cancelar Item']);
    expect(screen.queryByText(/Sangria/)).not.toBeInTheDocument();
  });

  it('as opções do layout trazem de volta o turno e a matrícula do frame de desktop', async () => {
    LAYOUT_OPTIONS.showRegisterAndShift = true;
    LAYOUT_OPTIONS.showOperatorRegistration = true;
    mockLocalApi();
    renderApp();
    await screen.findByText('0 pendentes');

    expect(screen.getByText('Caixa Aberto')).toBeInTheDocument();
    expect(screen.getByText('Turno 01')).toBeInTheDocument();
    expect(screen.getByText('Matrícula: #4409')).toBeInTheDocument();
  });

  it('cada atalho da lista faz o que diz e o F8 não mostra "em construção"', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');
    await scan(user, '7896655443210');
    // O foco sai da busca: o F2 tem que trazê-lo de volta.
    screen.getByRole('button', { name: 'Caixa PDV' }).focus();

    await user.keyboard('{F2}');
    expect(searchBox()).toHaveFocus();

    await user.keyboard('{F8}');
    expect(screen.queryByText(/construção/i)).not.toBeInTheDocument();
    expect(within(cartList()).getAllByRole('listitem')).toHaveLength(2);

    await user.keyboard('{Escape}');
    expect(
      screen.getByText('Item cancelado: Mouse Pad Ergonômico'),
    ).toBeInTheDocument();

    await user.keyboard('{F4}');
    expect(
      screen.getByRole('dialog', { name: 'Pagamento' }),
    ).toBeInTheDocument();
  });

  it('busca "pilha", adiciona 1x R$ 15,90 e, de novo, vira 2x R$ 31,80', async () => {
    mockLocalApi();
    const { user } = renderApp();

    await user.type(searchBox(), 'pilha');
    await user.click(
      screen.getByRole('option', { name: /Pilha AA Alcalina 4un/ }),
    );

    let line = within(cartList()).getByRole('listitem');
    expect(line).toHaveTextContent('Pilha AA Alcalina 4un');
    expect(line).toHaveTextContent('#EL-012 • Duracell / Loja ES');
    expect(within(line).getByText('R$ 15,90')).toBeInTheDocument();
    expect(within(line).getByText('1x R$ 15,90')).toBeInTheDocument();
    expect(searchBox()).toHaveValue('');

    await user.type(searchBox(), 'pilha{Enter}');

    line = within(cartList()).getByRole('listitem');
    expect(within(line).getByText('R$ 31,80')).toBeInTheDocument();
    expect(within(line).getByText('2x R$ 15,90')).toBeInTheDocument();
    expect(
      screen.getByText('1 item na sacola (2 unidades)'),
    ).toBeInTheDocument();
  });

  it('avisa quando a busca não acha nada', async () => {
    mockLocalApi();
    const { user } = renderApp();

    await user.type(searchBox(), 'geladeira');

    expect(
      screen.getByText('Nenhum produto encontrado para “geladeira”.'),
    ).toBeInTheDocument();
  });

  it('depois de um código desconhecido, a próxima leitura do leitor funciona', async () => {
    mockLocalApi();
    const { user } = renderApp();

    // O leitor não clica na busca: só digita o EAN e aperta Enter.
    await user.keyboard('7890000000000{Enter}');
    expect(
      await screen.findByText('Código 7890000000000 não cadastrado'),
    ).toBeInTheDocument();

    await user.keyboard('7891033481023{Enter}');

    expect(searchBox()).toHaveValue('');
    const line = within(cartList()).getByRole('listitem');
    expect(line).toHaveTextContent('Pilha AA Alcalina 4un');
    expect(within(line).getByText('1x R$ 15,90')).toBeInTheDocument();
  });

  it('muda a quantidade com − e + e tira o item selecionado com ESC', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');
    await scan(user, '7896655443210');

    await user.click(
      screen.getByRole('button', {
        name: 'Aumentar quantidade de Pilha AA Alcalina 4un',
      }),
    );
    expect(
      screen.getByText('2 itens na sacola (3 unidades)'),
    ).toBeInTheDocument();

    // A Pilha ficou selecionada pelo clique: o ESC tira ela, não a última.
    await user.keyboard('{Escape}');
    expect(
      screen.getByText('Item cancelado: Pilha AA Alcalina 4un'),
    ).toBeInTheDocument();
    expect(cartList()).not.toHaveTextContent('Pilha AA');

    await user.click(
      screen.getByRole('button', { name: 'Remover Mouse Pad Ergonômico' }),
    );
    expect(
      screen.queryByRole('list', { name: 'Itens na sacola' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('0 itens na sacola (0 unidades)'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Finalizar Venda/ }),
    ).toBeDisabled();
  });

  it('o leitor continua funcionando depois de cliques na sacola', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');

    await user.click(
      screen.getByRole('button', {
        name: 'Aumentar quantidade de Pilha AA Alcalina 4un',
      }),
    );
    // Dígito por dígito, como o leitor: o Enter não pode apertar o "+".
    await user.keyboard('7896655443210{Enter}');
    expect(
      screen.getByText('2 itens na sacola (3 unidades)'),
    ).toBeInTheDocument();
    expect(within(cartList()).getByText('2x R$ 15,90')).toBeInTheDocument();

    await user.click(within(cartList()).getByText('Pilha AA Alcalina 4un'));
    await user.click(
      screen.getByRole('button', {
        name: 'Remover Mouse Pad Ergonômico da sacola',
      }),
    );
    await user.keyboard('7896655443210{Enter}');
    expect(
      within(cartList()).getByText('Mouse Pad Ergonômico'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('2 itens na sacola (3 unidades)'),
    ).toBeInTheDocument();
  });

  it('pelo teclado, o foco fica no botão da quantidade', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');
    const increase = screen.getByRole('button', {
      name: 'Aumentar quantidade de Pilha AA Alcalina 4un',
    });

    increase.focus();
    await user.keyboard('{Enter}{Enter}');

    expect(within(cartList()).getByText('3x R$ 15,90')).toBeInTheDocument();
    expect(increase).toHaveFocus();
  });

  it('registra a venda do Figma: R$ 330,00 com troco de R$ 20,00', async () => {
    const { fetchMock } = mockLocalApi();
    const { user, main } = renderApp();
    await addFigmaSale(user);

    expect(
      screen.getByText('5 itens na sacola (7 unidades)'),
    ).toBeInTheDocument();
    expect(within(main).getByText('R$ 351,50')).toBeInTheDocument();

    await user.keyboard('{F4}');
    const dialog = await pay(user, { received: '350,00', discount: '21,50' });
    expect(within(dialog).getByText('R$ 330,00')).toBeInTheDocument();
    expect(within(dialog).getByText('Troco')).toBeInTheDocument();
    expect(within(dialog).getByText('R$ 20,00')).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: /Confirmar Venda/ }),
    );

    const heading = await screen.findByRole('heading', {
      name: 'Venda #OFF-0001 Registrada com Sucesso!',
    });
    expect(heading).toHaveFocus();
    const receipt = screen.getByRole('region', { name: 'Comprovante digital' });
    expect(receipt).toHaveTextContent('Dinheiro (Recebido R$ 350,00)');
    expect(receipt).toHaveTextContent('Subtotal (5 itens):R$ 351,50');
    expect(receipt).toHaveTextContent('- R$ 21,50');
    expect(receipt).toHaveTextContent('Pendente de Envio');
    expect(within(receipt).getByText('R$ 330,00')).toBeInTheDocument();
    expect(receipt).toHaveTextContent(
      'Troco devolvido: R$ 20,00 • Sem pendência financeira',
    );
    expect(
      screen.getByRole('region', { name: 'Itens registrados' }),
    ).toHaveTextContent('5 itens na sacola (7 unidades)');
    expect(
      screen.getByText('Caixa Livre • Pronto para Próximo Cliente'),
    ).toBeInTheDocument();

    const post = fetchMock.mock.calls.find(
      ([url, init]) => url.endsWith(':3001/sales') && init?.method === 'POST',
    );
    expect(JSON.parse(post![1]!.body as string).total).toBe(330);
    expect(await screen.findByText('1 pendente')).toBeInTheDocument();
  });

  it('bloqueia a confirmação e diz quanto falta com o recebido menor que o total', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await addFigmaSale(user);

    await user.click(screen.getByRole('button', { name: /Finalizar Venda/ }));
    const dialog = await pay(user, { received: '300', discount: '21,50' });

    expect(
      within(dialog).getByRole('button', { name: /Confirmar Venda/ }),
    ).toBeDisabled();
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'Falta receberR$ 30,00',
    );

    // O Enter no campo também não fecha a venda.
    await user.type(
      within(dialog).getByLabelText('Valor recebido (R$)'),
      '{Enter}',
    );
    expect(
      screen.getByRole('dialog', { name: 'Pagamento' }),
    ).toBeInTheDocument();
  });

  it('checkout rápido: F4 traz o total no recebido e o Enter confirma em dinheiro exato', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');
    await scan(user, '7891033481023');

    await user.keyboard('{F4}');
    const dialog = screen.getByRole('dialog', { name: 'Pagamento' });
    const received = within(dialog).getByLabelText('Valor recebido (R$)');
    expect(received).toHaveValue('31,80');
    expect(received).toHaveFocus();
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'TrocoR$ 0,00',
    );

    // O desconto muda o total, e o recebido acompanha.
    await user.type(
      within(dialog).getByLabelText('Desconto em R$ (opcional)'),
      '1,80{Enter}',
    );

    const receipt = await screen.findByRole('region', {
      name: 'Comprovante digital',
    });
    expect(receipt).toHaveTextContent('Dinheiro (Recebido R$ 30,00)');
    expect(receipt).toHaveTextContent('Troco devolvido: R$ 0,00');
  });

  it('checkout rápido: digitar outro valor no recebido calcula o troco', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');

    await user.keyboard('{F4}');
    // O valor preenchido está selecionado: o que se digita entra no lugar.
    await user.keyboard('50');

    const dialog = screen.getByRole('dialog', { name: 'Pagamento' });
    expect(within(dialog).getByLabelText('Valor recebido (R$)')).toHaveValue(
      '50',
    );
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'TrocoR$ 34,10',
    );

    await user.keyboard('{Enter}');
    expect(
      await screen.findByRole('region', { name: 'Comprovante digital' }),
    ).toHaveTextContent('Troco devolvido: R$ 34,10');
  });

  it('ESC fecha o pagamento e volta para a sacola', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');

    await user.click(screen.getByRole('button', { name: /Finalizar Venda/ }));
    expect(
      screen.getByRole('dialog', { name: 'Pagamento' }),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(cartList()).getAllByRole('listitem')).toHaveLength(1);
    // Aberto com o mouse, o pagamento devolve o foco à busca, e não ao botão.
    expect(searchBox()).toHaveFocus();
  });

  it('ENTER na venda registrada começa uma venda nova com a sacola vazia', async () => {
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');
    await user.keyboard('{F4}');
    await pay(user, { received: '20' });
    await user.keyboard('{Enter}');
    await screen.findByRole('heading', { name: /Registrada com Sucesso/ });

    await user.keyboard('{Enter}');

    expect(
      screen.getByRole('heading', { name: 'Venda em andamento' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('0 itens na sacola (0 unidades)'),
    ).toBeInTheDocument();
    expect(searchBox()).toHaveFocus();
  });

  it('F8 imprime o cupom e o WhatsApp abre com o texto da venda', async () => {
    mockLocalApi();
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const { user } = renderApp();
    await scan(user, '7891033481023');
    await user.keyboard('{F4}');
    await pay(user, { received: '20' });
    await user.keyboard('{Enter}');
    await screen.findByRole('heading', { name: /Registrada com Sucesso/ });

    // Um botão de imprimir só, e sem os termos técnicos do frame.
    expect(screen.getAllByRole('button', { name: /Imprimir/ })).toHaveLength(1);
    expect(screen.getByText('Leitor de código de barras pronto')).toBeVisible();
    for (const technical of [/Buffer de Saída/, /Identificador/, /Gaveta/]) {
      expect(screen.queryByText(technical)).not.toBeInTheDocument();
    }

    await user.keyboard('{F8}');
    expect(print).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /Imprimir Cupom/ }));
    expect(print).toHaveBeenCalledTimes(2);

    await user.click(
      screen.getByRole('button', { name: 'Enviar por WhatsApp' }),
    );
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining('https://wa.me/?text='),
      '_blank',
      'noopener,noreferrer',
    );
    const url = open.mock.calls[0][0] as string;
    expect(decodeURIComponent(url)).toContain('Venda #OFF-0001');
  });

  it('sem a API local, guarda a venda no navegador e avisa', async () => {
    mockLocalApi({ online: false });
    const { user } = renderApp();
    expect(
      await screen.findByText(
        'Serviço local fora do ar: vendas só neste computador',
      ),
    ).toBeInTheDocument();

    await scan(user, '7891033481023');
    await user.keyboard('{F4}');
    await pay(user, { received: '20' });
    await user.keyboard('{Enter}');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'O serviço local do caixa não respondeu. A venda ficou guardada à parte, só neste computador',
    );
    expect(alert).not.toHaveTextContent(/pdv-local-api|API/);
    expect(
      JSON.parse(window.localStorage.getItem('pdv.browserSales')!),
    ).toHaveLength(1);
    expect(await screen.findByText('1 pendente')).toBeInTheDocument();
  });

  it('envia a venda ao sistema central e mostra os avisos de estoque sem bloquear', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      stockWarnings: [
        {
          productId: BACKEND_PILHA.id,
          name: 'Pilha AA Alcalina 4un',
          stockQuantity: -1,
        },
      ],
    });
    const { user } = renderApp();
    // O produto real (R$ 16,90) entra pelo EAN do exemplo.
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/backend/api/v1/products',
        expect.anything(),
      ),
    );
    await scan(user, '7891033481023');
    expect(within(cartList()).getByText('1x R$ 16,90')).toBeInTheDocument();

    await user.keyboard('{F4}');
    await user.keyboard('{Enter}');

    expect(
      await screen.findByText(
        'Estoque ficou negativo: Pilha AA Alcalina 4un (\u22121 un.)',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Comprovante digital' }),
    ).toHaveTextContent('Enviada');
    const post = fetchMock.mock.calls.find(
      ([url]) => url === '/backend/api/v1/sales',
    );
    expect(JSON.parse(post![1]!.body as string)).toMatchObject({
      items: [{ productId: BACKEND_PILHA.id, quantity: 1, unitPrice: 1690 }],
      paymentMethod: 'cash',
      receivedAmount: 1690,
    });
    expect(screen.getByText('0 pendentes')).toBeInTheDocument();

    // O aviso não segura o caixa: o Enter já começa a próxima venda.
    await user.keyboard('{Enter}');
    expect(searchBox()).toHaveFocus();
  });

  it('sem o sistema central, a venda fica pendente e "Reenviar pendentes" envia depois', async () => {
    const { backend } = mockLocalApi({ backendOnline: true });
    const { user } = renderApp();
    await scan(user, '7891033481023');
    // A internet cai durante a venda.
    backend.online = false;
    await user.keyboard('{F4}');
    await user.keyboard('{Enter}');

    const receipt = await screen.findByRole('region', {
      name: 'Comprovante digital',
    });
    expect(receipt).toHaveTextContent('Pendente de Envio');
    // Sem internet, o pendente aparece sem termos técnicos.
    expect(screen.queryByText(/Buffer|ping/)).not.toBeInTheDocument();
    expect(await screen.findByText('1 pendente')).toBeInTheDocument();
    expect(
      JSON.parse(window.localStorage.getItem('pdv.pendingSales')!),
    ).toHaveLength(1);

    await user.click(
      screen.getByRole('button', { name: 'Reenviar pendentes' }),
    );
    expect(
      await screen.findByText(
        'Sistema central fora do ar: 1 venda continua pendente.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('1 pendente')).toBeInTheDocument();

    backend.online = true;
    await user.click(
      screen.getByRole('button', { name: 'Reenviar pendentes' }),
    );
    expect(
      await screen.findByText('1 venda enviada ao sistema central.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('0 pendentes')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Reenviar pendentes' }),
    ).not.toBeInTheDocument();
  });

  it('venda com produto de exemplo conta como pendente até o reenvio, que a deixa só no caixa', async () => {
    // O caixa abriu sem o backend: vende os produtos de exemplo.
    const { fetchMock, backend } = mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');
    await user.keyboard('{F4}');
    await user.keyboard('{Enter}');
    expect(await screen.findByText('1 pendente')).toBeInTheDocument();

    backend.online = true;
    await user.click(
      screen.getByRole('button', { name: 'Reenviar pendentes' }),
    );

    expect(
      await screen.findByText(
        'OFF-0001 fica só no caixa: venda com produto de exemplo, que o sistema central não conhece.',
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText('0 pendentes')).toBeInTheDocument();
    // O backend não conhece o produto: a venda nem foi para ele.
    expect(
      fetchMock.mock.calls.some(([url]) => url === '/backend/api/v1/sales'),
    ).toBe(false);
  });

  it('com as seções em construção ligadas, o menu do v2 abre "Em construção" e a sacola continua', async () => {
    LAYOUT_OPTIONS.showSectionsUnderConstruction = true;
    mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');
    const menu = screen.getByRole('navigation', { name: 'Menu do caixa' });
    expect(
      within(menu)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      'Caixa PDV',
      'Produtos & Preços',
      'Histórico de Vendas',
      'Fechamento de Caixa',
    ]);

    await user.click(
      screen.getByRole('button', { name: 'Histórico de Vendas' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Histórico de Vendas' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Em construção')).toBeInTheDocument();

    // F2 em outra página volta ao caixa, com a busca pronta.
    await user.keyboard('{F2}');
    expect(screen.getByRole('button', { name: 'Caixa PDV' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(searchBox()).toHaveFocus();
    expect(
      within(cartList()).getByText('Pilha AA Alcalina 4un'),
    ).toBeInTheDocument();

    // Pelo menu ou pelo "Voltar", a busca também fica pronta para o leitor.
    await user.click(
      screen.getByRole('button', { name: 'Fechamento de Caixa' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Voltar para o Caixa PDV' }),
    );
    expect(searchBox()).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Caixa PDV' }));
    expect(searchBox()).toHaveFocus();
  });
});

describe('Estoque na sacola', () => {
  const PILHA_1_UN = { ...BACKEND_PILHA, stockQuantity: 1 };

  /** O aviso dentro da área role="status" do caixa (null se não estiver lá). */
  function notice(text: string) {
    return screen.getByText(text).closest('[role="status"]');
  }

  async function finishSale(user: User) {
    await user.keyboard('{F4}');
    await user.keyboard('{Enter}');
    await screen.findByRole('heading', { name: /Registrada com Sucesso/ });
  }

  it('mostra o estoque na busca e na linha', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [{ ...BACKEND_PILHA, stockQuantity: 3 }],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    await user.type(searchBox(), 'pilha');
    expect(
      screen.getByRole('option', { name: /Pilha AA Alcalina 4un/ }),
    ).toHaveTextContent('3 un. em estoque');
    await user.keyboard('{Enter}');

    expect(within(cartList()).getByRole('listitem')).toHaveTextContent(
      '3 un. em estoque',
    );
  });

  it('avisar (padrão): com 1 un., a 2ª unidade entra com aviso na linha', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [PILHA_1_UN],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    await scan(user, '7891033481023');
    expect(within(cartList()).getByRole('listitem')).toHaveTextContent(
      '1 un. em estoque',
    );

    await scan(user, '7891033481023');

    expect(
      notice(
        'Atenção: Pilha AA Alcalina 4un tem só 1 un. em estoque. O item entrou na sacola.',
      ),
    ).toBeInTheDocument();
    const line = within(cartList()).getByRole('listitem');
    expect(within(line).getByText('2x R$ 16,90')).toBeInTheDocument();
    expect(line).toHaveTextContent('Aviso: Só 1 un. em estoque');
    expect(searchBox()).toHaveFocus();
  });

  it('bloquear: com 1 un., nem o "+" nem o leitor colocam a 2ª unidade', async () => {
    stockRule.mode = 'block';
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [PILHA_1_UN],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);
    await scan(user, '7891033481023');
    const increase = screen.getByRole('button', {
      name: 'Aumentar quantidade de Pilha AA Alcalina 4un',
    });

    await user.click(increase);

    expect(
      notice(
        'Item não adicionado: Pilha AA Alcalina 4un tem só 1 un. em estoque.',
      ),
    ).toBeInTheDocument();
    expect(within(cartList()).getByText('1x R$ 16,90')).toBeInTheDocument();
    expect(searchBox()).toHaveFocus();

    // Pelo teclado, o foco também volta para a busca.
    increase.focus();
    await user.keyboard('{Enter}');
    expect(searchBox()).toHaveFocus();

    await scan(user, '7891033481023');
    expect(within(cartList()).getByText('1x R$ 16,90')).toBeInTheDocument();
    expect(
      screen.getByText('1 item na sacola (1 unidade)'),
    ).toBeInTheDocument();
  });

  it('bloquear: com 0 un., o leitor não coloca o item e a leitura seguinte funciona', async () => {
    stockRule.mode = 'block';
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [BACKEND_PILHA, BACKEND_MOUSE_PAD],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    await scan(user, '7891033481023');

    expect(
      screen.getByText(
        'Item não adicionado: Pilha AA Alcalina 4un está sem estoque.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: 'Itens na sacola' }),
    ).not.toBeInTheDocument();
    expect(searchBox()).toHaveValue('');
    expect(searchBox()).toHaveFocus();

    await scan(user, '7896655443210');

    const line = within(cartList()).getByRole('listitem');
    expect(line).toHaveTextContent('Mouse Pad Ergonômico');
    expect(line).toHaveTextContent('5 un. em estoque');
    expect(screen.queryByText(/Item não adicionado/)).not.toBeInTheDocument();
  });

  it('bloquear: cada leitura recusada do mesmo item é anunciada de novo', async () => {
    stockRule.mode = 'block';
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [BACKEND_PILHA],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);
    const message =
      'Item não adicionado: Pilha AA Alcalina 4un está sem estoque.';

    await scan(user, '7891033481023');
    const first = screen.getByText(message);

    await scan(user, '7891033481023');

    // Mesmo texto, nó novo: o leitor de tela anuncia a segunda recusa.
    const second = screen.getByText(message);
    expect(second).not.toBe(first);
    expect(first).not.toBeInTheDocument();
    expect(notice(message)).toBeInTheDocument();
    expect(searchBox()).toHaveFocus();
  });

  it('avisar: a partir da 3ª unidade sem estoque, cada "+" é anunciado de novo', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [PILHA_1_UN],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);
    const message =
      'Atenção: Pilha AA Alcalina 4un tem só 1 un. em estoque. O item entrou na sacola.';
    await scan(user, '7891033481023');
    const increase = screen.getByRole('button', {
      name: 'Aumentar quantidade de Pilha AA Alcalina 4un',
    });

    await user.click(increase);
    const first = screen.getByText(message);
    await user.click(increase);

    expect(within(cartList()).getByText('3x R$ 16,90')).toBeInTheDocument();
    expect(screen.getByText(message)).not.toBe(first);
    expect(notice(message)).toBeInTheDocument();
  });

  it('avisar: com 0 un., o leitor coloca o item com aviso e a leitura seguinte funciona', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [BACKEND_PILHA, BACKEND_MOUSE_PAD],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    await scan(user, '7891033481023');
    expect(
      screen.getByText(
        'Atenção: Pilha AA Alcalina 4un está sem estoque. O item entrou na sacola.',
      ),
    ).toBeInTheDocument();
    expect(within(cartList()).getByRole('listitem')).toHaveTextContent(
      'Aviso: Sem estoque',
    );

    await scan(user, '7896655443210');
    expect(
      screen.getByText('2 itens na sacola (2 unidades)'),
    ).toBeInTheDocument();
    expect(searchBox()).toHaveValue('');
  });

  it('permitir: a 2ª unidade entra sem aviso, como antes', async () => {
    stockRule.mode = 'allow';
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [PILHA_1_UN],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    await scan(user, '7891033481023');
    await scan(user, '7891033481023');

    expect(within(cartList()).getByText('2x R$ 16,90')).toBeInTheDocument();
    expect(screen.queryByText(/Atenção:/)).not.toBeInTheDocument();
    expect(cartList()).not.toHaveTextContent('Aviso');
  });

  it('sem o backend, o estoque aparece "não conferido" e a venda segue', async () => {
    // Nem no modo bloquear o estoque desconhecido segura a venda (ADR-05).
    stockRule.mode = 'block';
    mockLocalApi();
    const { user } = renderApp();

    await scan(user, '7891033481023');
    await scan(user, '7891033481023');

    const line = within(cartList()).getByRole('listitem');
    expect(line).toHaveTextContent('Estoque não conferido');
    expect(within(line).getByText('2x R$ 15,90')).toBeInTheDocument();

    await finishSale(user);
  });

  it('a venda seguinte já mostra o estoque sem as unidades da anterior', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [{ ...BACKEND_PILHA, stockQuantity: 3 }],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);
    await scan(user, '7891033481023');
    await scan(user, '7891033481023');
    await finishSale(user);
    await waitForProducts(fetchMock, 2);

    await user.keyboard('{Enter}');
    await user.type(searchBox(), 'pilha');

    expect(
      screen.getByRole('option', { name: /Pilha AA Alcalina 4un/ }),
    ).toHaveTextContent('1 un. em estoque');
    await user.keyboard('{Enter}');
    expect(within(cartList()).getByRole('listitem')).toHaveTextContent(
      '1 un. em estoque',
    );
  });

  it('se o backend cai, a venda seguinte continua com os produtos reais e o estoque "não conferido"', async () => {
    const { fetchMock, backend } = mockLocalApi({
      backendOnline: true,
      backendProducts: [{ ...BACKEND_PILHA, stockQuantity: 3 }],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);
    await scan(user, '7891033481023');
    backend.online = false;
    await finishSale(user);
    await waitForProducts(fetchMock, 2);

    await user.keyboard('{Enter}');
    await user.type(searchBox(), 'pilha');

    // R$ 16,90 é o preço real: o caixa não voltou para o produto de exemplo.
    const option = await screen.findByRole('option', {
      name: /Estoque não conferido/,
    });
    expect(option).toHaveTextContent('R$ 16,90');
    await user.keyboard('{Enter}');
    const line = within(cartList()).getByRole('listitem');
    expect(within(line).getByText('1x R$ 16,90')).toBeInTheDocument();
    expect(line).toHaveTextContent('Estoque não conferido');
  });
});

describe('Leitura de código não cadastrado', () => {
  function cartIsEmpty() {
    return screen.queryByRole('list', { name: 'Itens na sacola' }) === null;
  }

  it('código não cadastrado: recarrega os produtos uma vez, nada entra e o código fica selecionado', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [BACKEND_PILHA, BACKEND_MOUSE_PAD],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    await user.keyboard('7890000000000{Enter}');

    expect(
      await screen.findByText('Código 7890000000000 não cadastrado'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Leitura descartada/)).toBeInTheDocument();
    expect(cartIsEmpty()).toBe(true);
    expect(productLoads(fetchMock)).toBe(2);
    const input = searchBox() as HTMLInputElement;
    expect(input).toHaveValue('7890000000000');
    expect(input).toHaveFocus();
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 13]);

    // O aviso não prende o leitor: o Enter da próxima leitura adiciona o item.
    await user.keyboard('7896655443210{Enter}');
    expect(
      within(cartList()).getByText('Mouse Pad Ergonômico'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/não cadastrado/)).not.toBeInTheDocument();
    expect(searchBox()).toHaveValue('');
  });

  it('código que é parte do EAN de outro produto não adiciona esse produto', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [BACKEND_PILHA, BACKEND_MOUSE_PAD],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    // "78966554" é o começo do EAN do Mouse Pad: antes, o Enter o adicionava.
    await scan(user, '78966554');

    expect(
      await screen.findByText('Código 78966554 não cadastrado'),
    ).toBeInTheDocument();
    expect(cartIsEmpty()).toBe(true);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('acha o produto cadastrado no ERP depois que o caixa abriu', async () => {
    const { fetchMock, products } = mockLocalApi({
      backendOnline: true,
      backendProducts: [BACKEND_PILHA],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);
    products.push({ ...BACKEND_MOUSE_PAD });

    await scan(user, '7896655443210');

    expect(
      await within(
        await screen.findByRole('list', { name: 'Itens na sacola' }),
      ).findByText('Mouse Pad Ergonômico'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/não cadastrado/)).not.toBeInTheDocument();
    expect(searchBox()).toHaveValue('');
  });

  it('item sem estoque segue a regra da sacola, sem aviso de código e sem recarga', async () => {
    stockRule.mode = 'block';
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [BACKEND_PILHA],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    await scan(user, '7891033481023');

    expect(
      screen.getByText(
        'Item não adicionado: Pilha AA Alcalina 4un está sem estoque.',
      ),
    ).toBeInTheDocument();
    expect(cartIsEmpty()).toBe(true);
    expect(screen.queryByText(/não cadastrado/)).not.toBeInTheDocument();
    expect(productLoads(fetchMock)).toBe(1);
  });

  it('enquanto os produtos carregam, mostra "Carregando produtos" e a leitura entra quando chegam', async () => {
    let release = () => {};
    const productsGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    mockLocalApi({ backendOnline: true, productsGate });
    const { user } = renderApp();

    await user.type(searchBox(), 'pilha');
    expect(screen.getByText('Carregando produtos…')).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum produto/)).not.toBeInTheDocument();

    await user.clear(searchBox());
    await scan(user, '7891033481023');
    expect(screen.getByText('Carregando produtos…')).toBeInTheDocument();
    expect(cartIsEmpty()).toBe(true);

    release();
    expect(
      await within(
        await screen.findByRole('list', { name: 'Itens na sacola' }),
      ).findByText('Pilha AA Alcalina 4un'),
    ).toBeInTheDocument();
  });

  it('sem nenhum produto carregado, avisa "Produtos indisponíveis" em vez de "não encontrado"', async () => {
    const { fetchMock } = mockLocalApi({
      backendOnline: true,
      backendProducts: [],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);

    await user.type(searchBox(), 'pilha');
    expect(
      await screen.findByText(/Produtos indisponíveis no momento/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Nenhum produto encontrado/),
    ).not.toBeInTheDocument();

    await user.clear(searchBox());
    await scan(user, '7891033481023');
    expect(
      await screen.findByText('Produtos indisponíveis no momento'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/não cadastrado/)).not.toBeInTheDocument();
  });

  it('com o pagamento aberto, a leitura não muda o valor recebido nem confirma a venda', async () => {
    // O leitor é reconhecido pelo intervalo entre as teclas (50 ms); com o
    // relógio parado, uma máquina lenta não faz a leitura parecer digitação.
    let now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    const { sales } = mockLocalApi();
    const { user } = renderApp();
    await scan(user, '7891033481023');
    await user.keyboard('{F4}');
    const dialog = screen.getByRole('dialog', { name: 'Pagamento' });
    const received = within(dialog).getByLabelText('Valor recebido (R$)');
    expect(received).toHaveValue('15,90');

    // O leitor digita no recebido, que está em foco, e aperta Enter.
    await user.keyboard('7896655443210{Enter}');

    expect(received).toHaveValue('15,90');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Leitura ignorada: o pagamento está aberto.',
    );
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'TrocoR$ 0,00',
    );
    expect(
      screen.queryByRole('heading', { name: /Registrada com Sucesso/ }),
    ).not.toBeInTheDocument();
    expect(sales).toHaveLength(0);

    // Um valor digitado pelo operador também não muda com a leitura.
    await user.clear(received);
    await user.type(received, '20');
    // A pessoa para de digitar antes de passar o produto no leitor.
    now += 80;
    await user.keyboard('7896655443210{Enter}');
    expect(received).toHaveValue('20');
    expect(sales).toHaveLength(0);

    // Fechado o pagamento, a sacola continua só com a Pilha.
    await user.keyboard('{Escape}');
    expect(within(cartList()).getAllByRole('listitem')).toHaveLength(1);
    clock.mockRestore();
  });

  it('com o foco fora da busca, a leitura vai para a busca e não aperta o botão', async () => {
    const { fetchMock, backend } = mockLocalApi({
      backendOnline: true,
      backendProducts: [BACKEND_PILHA, BACKEND_MOUSE_PAD],
    });
    const { user } = renderApp();
    await waitForProducts(fetchMock);
    await scan(user, '7896655443210');
    backend.online = false;
    await user.keyboard('{F4}');
    await user.keyboard('{Enter}');
    await screen.findByRole('heading', { name: /Registrada com Sucesso/ });
    await screen.findByText('1 pendente');

    const backendSales = () =>
      fetchMock.mock.calls.filter(
        ([url, init]) =>
          url === '/backend/api/v1/sales' && init?.method === 'POST',
      ).length;
    await user.click(
      screen.getByRole('button', { name: 'Reenviar pendentes' }),
    );
    await screen.findByText(
      'Sistema central fora do ar: 1 venda continua pendente.',
    );
    const resends = backendSales();

    // Na venda registrada, com o foco no botão: abre a venda nova com o item.
    await user.keyboard('7896655443210{Enter}');
    expect(
      await screen.findByRole('heading', { name: 'Venda em andamento' }),
    ).toBeInTheDocument();
    expect(
      await within(
        await screen.findByRole('list', { name: 'Itens na sacola' }),
      ).findByText('Mouse Pad Ergonômico'),
    ).toBeInTheDocument();
    expect(searchBox()).toHaveFocus();
    expect(backendSales()).toBe(resends);

    // Na sacola, depois de clicar no botão de novo.
    await user.click(
      screen.getByRole('button', { name: 'Reenviar pendentes' }),
    );
    await waitFor(() => expect(backendSales()).toBe(resends + 1));
    await user.keyboard('7896655443210{Enter}');
    expect(
      await within(cartList()).findByText('2x R$ 24,90'),
    ).toBeInTheDocument();
    expect(backendSales()).toBe(resends + 1);
    expect(searchBox()).toHaveFocus();
  });
});
