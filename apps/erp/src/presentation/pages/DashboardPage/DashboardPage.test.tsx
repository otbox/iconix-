import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaleDetail } from '../../../domain/sale/sale.types.js';
import { clearAccessToken } from '../../../infrastructure/api/backendApi.js';
import {
  mockSalesBackend,
  renderSalesHistory,
  TEST_NOW,
  TEST_SALES,
} from '../SalesHistoryPage/salesTestBackend.js';

// O Início usa o mesmo backend falso do Histórico de Vendas: hoje
// (17/11/2026, 17:00) tem três vendas, 16:42 (R$ 137,00 com R$ 10,00 de
// desconto), 16:15 (R$ 65,80) e 09:05 (R$ 17,10), e há uma de dez dias atrás.

beforeEach(() => {
  clearAccessToken();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Sábado, 14/11, dentro dos 7 dias mas fora de hoje.
const SATURDAY_SALE: SaleDetail = {
  id: 'venda-sabado',
  soldAt: new Date(2026, 10, 14, 10, 30).toISOString(),
  subtotal: 3290,
  discount: 0,
  total: 3290,
  paymentMethod: 'cash',
  receivedAmount: 5000,
  items: [
    {
      productId: 'cafe',
      name: 'Café Especial 500g',
      quantity: 1,
      unitPrice: 3290,
      total: 3290,
    },
  ],
};

function openDashboard() {
  return renderSalesHistory('/');
}

function kpis() {
  return screen.getByRole('region', { name: 'Resumo do período' });
}

function recentSales() {
  return screen.getByRole('region', { name: /Últimas vendas/ });
}

async function waitForDashboard() {
  await screen.findByText(/Atualizado às/, undefined, { timeout: 5000 });
}

describe('Início (painel de vendas)', () => {
  it('com vendas hoje mostra total, quantidade, ticket médio e a lista com horário', async () => {
    const backend = mockSalesBackend();
    openDashboard();
    await waitForDashboard();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Início' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Hoje, 17/11/2026')).toBeInTheDocument();
    const numbers = kpis();
    // 137,00 + 65,80 + 17,10 = 219,90; ÷ 3 = 73,30.
    expect(numbers).toHaveTextContent('Total vendido hojeR$ 219,90');
    expect(numbers).toHaveTextContent('Descontos: R$ 10,00');
    expect(numbers).toHaveTextContent('Nº de vendas3');
    expect(numbers).toHaveTextContent('Última às 16:42');
    expect(numbers).toHaveTextContent('Ticket médioR$ 73,30');

    const cards = within(recentSales()).getAllByRole('listitem');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent('16:42');
    expect(cards[0]).toHaveTextContent('R$ 137,00');
    expect(cards[2]).toHaveTextContent('09:05');

    const ranking = screen.getByRole('region', {
      name: /Mais Vendidos no Período/,
    });
    expect(within(ranking).getAllByRole('listitem')[0]).toHaveTextContent(
      'Pilha AA Alcalina 4un',
    );
    expect(screen.getByText('Atualizado às 17:00')).toBeInTheDocument();
    expect(backend.salesRequests()).toEqual(
      expect.arrayContaining([
        '/api/v1/sales/summary?from=2026-11-17&to=2026-11-17',
        '/api/v1/sales?from=2026-11-17&to=2026-11-17&page=1&limit=10',
      ]),
    );
  });

  it('avisa que a venda feita sem internet só aparece depois do reenvio', async () => {
    mockSalesBackend();
    openDashboard();
    await waitForDashboard();

    expect(
      screen.getByText(/só aparece aqui depois que o PDV a reenviar/),
    ).toBeInTheDocument();
  });

  it('7 dias troca os números e a lista juntos, com o dia de cada venda', async () => {
    const backend = mockSalesBackend({
      sales: [...TEST_SALES, SATURDAY_SALE],
    });
    const { user } = openDashboard();
    await waitForDashboard();

    await user.click(screen.getByRole('button', { name: '7 dias' }));

    await waitFor(() =>
      expect(kpis()).toHaveTextContent('Total vendidoR$ 252,80'),
    );
    expect(kpis()).toHaveTextContent('Nº de vendas4');
    expect(screen.getByText('11/11/2026 a 17/11/2026')).toBeInTheDocument();
    const cards = within(recentSales()).getAllByRole('listitem');
    expect(cards).toHaveLength(4);
    expect(cards[3]).toHaveTextContent('14/11 10:30');
    expect(screen.getByRole('button', { name: '7 dias' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(backend.salesRequests()).toContain(
      '/api/v1/sales/summary?from=2026-11-11&to=2026-11-17',
    );
    // O atalho para o histórico leva o mesmo período.
    expect(
      screen.getByRole('link', { name: 'Ver todas no Histórico de Vendas' }),
    ).toHaveAttribute(
      'href',
      '/historico-de-vendas?de=2026-11-11&ate=2026-11-17',
    );
  });

  it('tocar numa venda mostra os itens dela', async () => {
    mockSalesBackend();
    const { user } = openDashboard();
    await waitForDashboard();

    await user.click(within(recentSales()).getAllByRole('button')[0]);

    const detail = await screen.findByRole('complementary', {
      name: 'Detalhe da venda',
    });
    expect(
      await within(detail).findByText('Caixa de Som Bluetooth'),
    ).toBeInTheDocument();
    expect(detail).toHaveTextContent('Cabo USB-C 1,5m');

    await user.click(within(detail).getByRole('button', { name: 'Fechar' }));
    expect(
      screen.queryByRole('complementary', { name: 'Detalhe da venda' }),
    ).not.toBeInTheDocument();
  });

  it('"Atualizar" busca de novo e troca a hora da atualização', async () => {
    const backend = mockSalesBackend();
    const { user } = openDashboard();
    await waitForDashboard();
    const before = backend
      .salesRequests()
      .filter((path) => path.startsWith('/api/v1/sales/summary')).length;

    vi.setSystemTime(new Date(2026, 10, 17, 17, 5));
    await user.click(screen.getByRole('button', { name: 'Atualizar' }));

    expect(await screen.findByText('Atualizado às 17:05')).toBeInTheDocument();
    expect(
      backend
        .salesRequests()
        .filter((path) => path.startsWith('/api/v1/sales/summary')),
    ).toHaveLength(before + 1);
  });

  it('dia sem vendas mostra a mensagem de vazio e os números zerados', async () => {
    mockSalesBackend({ sales: [] });
    openDashboard();
    await waitForDashboard();

    expect(kpis()).toHaveTextContent('Total vendido hojeR$ 0,00');
    expect(kpis()).toHaveTextContent('Nº de vendas0');
    expect(kpis()).toHaveTextContent('Nenhuma ainda');
    expect(recentSales()).toHaveTextContent('Nenhuma venda hoje ainda.');
    expect(
      within(recentSales()).queryByRole('listitem'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Sem vendas no período para montar o ranking.'),
    ).toBeInTheDocument();
  });

  it('com o backend fora do ar mostra o erro e "Tentar novamente" volta a carregar', async () => {
    const backend = mockSalesBackend({ down: true });
    const { user } = openDashboard();

    const alert = await screen.findByRole('alert', undefined, {
      timeout: 5000,
    });
    expect(alert).toHaveTextContent('Falha ao carregar o painel de vendas');
    // Sem números inventados nem lista no lugar do erro.
    expect(
      screen.queryByRole('region', { name: 'Resumo do período' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();

    backend.setDown(false);
    await user.click(
      within(alert).getByRole('button', { name: 'Tentar novamente' }),
    );

    await waitForDashboard();
    expect(kpis()).toHaveTextContent('R$ 219,90');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
