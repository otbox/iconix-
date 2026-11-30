import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAccessToken } from '../../../infrastructure/api/backendApi.js';
import { PHONE_MEDIA_QUERY } from '../../hooks/useMediaQuery.js';
import {
  mockSalesBackend,
  renderSalesHistory,
  TEST_NOW,
} from './salesTestBackend.js';

beforeEach(() => {
  clearAccessToken();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function salesTable() {
  return screen.getByRole('table');
}

/** As linhas de venda da tabela (sem o cabeçalho). */
function saleRows() {
  const [, body] = within(salesTable()).getAllByRole('rowgroup');
  return within(body).getAllByRole('row');
}

function topProducts() {
  return screen.getByRole('region', { name: /Mais Vendidos no Período/ });
}

async function waitForSales() {
  await screen.findByRole('table', undefined, { timeout: 5000 });
}

describe('Histórico de Vendas', () => {
  it('lista as vendas de hoje com horário, total e forma de pagamento, a mais recente primeiro', async () => {
    const backend = mockSalesBackend();
    renderSalesHistory();
    await waitForSales();

    const rows = saleRows();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('16:42');
    expect(rows[0]).toHaveTextContent('R$ 137,00');
    expect(rows[0]).toHaveTextContent('R$ 10,00');
    expect(rows[0]).toHaveTextContent('Dinheiro');
    expect(rows[0]).toHaveTextContent('4 itens');
    expect(rows[1]).toHaveTextContent('16:15');
    expect(rows[2]).toHaveTextContent('09:05');
    expect(screen.getByText(/3 vendas no período/)).toBeInTheDocument();
    expect(
      screen.getByText(/só aparece aqui depois que ele a reenviar/),
    ).toBeInTheDocument();
    // Sem datas no endereço, a tela pede hoje.
    expect(backend.salesRequests()).toContain(
      '/api/v1/sales?from=2026-11-17&to=2026-11-17&page=1&limit=20',
    );
  });

  it('mostra os mais vendidos do período por unidades', async () => {
    mockSalesBackend();
    renderSalesHistory();
    await waitForSales();

    const items = within(topProducts()).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Pilha AA Alcalina 4un');
    expect(items[0]).toHaveTextContent('3 un');
    expect(items[0]).toHaveTextContent('R$ 51,30');
    expect(items).toHaveLength(4);
  });

  it('trocar o período troca a lista e os mais vendidos juntos e vai para o endereço', async () => {
    const backend = mockSalesBackend();
    const { router, user } = renderSalesHistory();
    await waitForSales();

    await user.click(screen.getByRole('button', { name: '7 dias' }));
    await waitFor(() => expect(saleRows()).toHaveLength(3));
    expect(router.state.location.search).toBe('?de=2026-11-11&ate=2026-11-17');

    await user.click(screen.getByRole('button', { name: 'Mês' }));
    await waitFor(() => expect(saleRows()).toHaveLength(4));
    expect(saleRows()[3]).toHaveTextContent('07/11');
    expect(within(topProducts()).getAllByRole('listitem')[0]).toHaveTextContent(
      'Cabo USB-C 1,5m',
    );
    expect(backend.salesRequests()).toEqual(
      expect.arrayContaining([
        '/api/v1/sales?from=2026-11-01&to=2026-11-17&page=1&limit=20',
        '/api/v1/sales/top-products?from=2026-11-01&to=2026-11-17&limit=5',
      ]),
    );
    expect(screen.getByRole('button', { name: 'Mês' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('abre o período e o produto que vieram no endereço', async () => {
    const backend = mockSalesBackend();
    renderSalesHistory(
      '/historico-de-vendas?de=2026-11-01&ate=2026-11-17&produto=cafe',
    );
    await waitForSales();

    expect(saleRows()).toHaveLength(1);
    expect(saleRows()[0]).toHaveTextContent('16:15');
    expect(backend.salesRequests()).toContain(
      '/api/v1/sales?from=2026-11-01&to=2026-11-17&productId=cafe&page=1&limit=20',
    );
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Produto' })).toHaveValue(
        'cafe',
      ),
    );
  });

  it('abrir uma venda mostra os itens com quantidade e preço e o fechamento', async () => {
    mockSalesBackend();
    const { user } = renderSalesHistory();
    await waitForSales();

    await user.click(
      within(saleRows()[0]).getByRole('button', { name: /Ver itens/ }),
    );

    const panel = await screen.findByRole('complementary', {
      name: 'Detalhe da venda',
    });
    const items = await within(panel).findAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Caixa de Som Bluetooth');
    expect(items[0]).toHaveTextContent('Qtd: 1 un');
    expect(items[0]).toHaveTextContent('R$ 82,90');
    expect(items[2]).toHaveTextContent('Qtd: 2 un');
    expect(items[2]).toHaveTextContent('R$ 17,10');
    expect(panel).toHaveTextContent('Subtotal');
    expect(panel).toHaveTextContent('R$ 147,00');
    expect(panel).toHaveTextContent('- R$ 10,00');
    expect(panel).toHaveTextContent('Total pagoR$ 137,00');

    await user.click(within(panel).getByRole('button', { name: 'Fechar' }));
    expect(
      screen.queryByRole('complementary', { name: 'Detalhe da venda' }),
    ).not.toBeInTheDocument();
  });

  it('período sem vendas mostra "Nenhuma venda no período" e volta para hoje', async () => {
    mockSalesBackend();
    const { user } = renderSalesHistory(
      '/historico-de-vendas?de=2026-10-01&ate=2026-10-31',
    );

    expect(
      await screen.findByText('Nenhuma venda no período', undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(topProducts()).toHaveTextContent(
      'Sem vendas no período para montar o ranking.',
    );

    await user.click(
      screen.getByRole('button', { name: 'Exibir vendas de hoje' }),
    );
    await waitFor(() => expect(saleRows()).toHaveLength(3));
  });

  it('backend fora do ar mostra o erro com "Tentar novamente", sem lista inventada', async () => {
    const backend = mockSalesBackend({ down: true });
    const { user } = renderSalesHistory();

    const alert = await screen.findByRole('alert', undefined, {
      timeout: 5000,
    });
    expect(alert).toHaveTextContent('Não foi possível carregar o histórico');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: /Mais Vendidos/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Nenhuma venda no período'),
    ).not.toBeInTheDocument();

    backend.setDown(false);
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitForSales();
    expect(saleRows()).toHaveLength(3);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('mostra o carregando enquanto o backend não responde', async () => {
    // A resposta só sai quando o teste liberar: sem isso, em máquina lenta o
    // carregando some antes da primeira checagem.
    let release!: () => void;
    mockSalesBackend({
      gate: new Promise<void>((resolve) => {
        release = resolve;
      }),
    });
    renderSalesHistory();

    expect(await screen.findByText('Carregando vendas…')).toBeInTheDocument();
    release();
    await waitForSales();
    expect(screen.queryByText('Carregando vendas…')).not.toBeInTheDocument();
  });

  it('a forma de pagamento fica travada enquanto o caixa só aceita dinheiro', async () => {
    mockSalesBackend();
    renderSalesHistory();
    await waitForSales();

    expect(
      screen.getByRole('combobox', { name: /Forma de pagamento/ }),
    ).toBeDisabled();
    expect(
      screen.getByText('Disponível quando houver Pix/cartão'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/operador/i)).not.toBeInTheDocument();
  });

  it('datas customizadas filtram o período escolhido', async () => {
    const backend = mockSalesBackend();
    const { user } = renderSalesHistory();
    await waitForSales();

    await user.click(
      screen.getByRole('button', { name: 'Datas customizadas' }),
    );
    const from = screen.getByLabelText('De');
    await user.clear(from);
    await user.type(from, '2026-11-07');

    await waitFor(() => expect(saleRows()).toHaveLength(4));
    expect(backend.salesRequests()).toContain(
      '/api/v1/sales?from=2026-11-07&to=2026-11-17&page=1&limit=20',
    );
  });
});

describe('Histórico de Vendas no celular', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === PHONE_MEDIA_QUERY,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });

  it('mostra as vendas em cartões e abre o detalhe por cima da tela', async () => {
    mockSalesBackend();
    const { user } = renderSalesHistory();

    const list = await screen.findByRole(
      'list',
      { name: 'Vendas realizadas' },
      { timeout: 5000 },
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const cards = within(list).getAllByRole('button');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent('16:42');
    expect(cards[0]).toHaveTextContent('Desconto: -R$ 10,00');
    expect(cards[1]).toHaveTextContent('Sem desconto');

    await user.click(cards[0]);
    const dialog = await screen.findByRole('dialog', {
      name: 'Detalhe da venda',
    });
    expect(
      await within(dialog).findByText('Caixa de Som Bluetooth'),
    ).toBeInTheDocument();
  });
});
