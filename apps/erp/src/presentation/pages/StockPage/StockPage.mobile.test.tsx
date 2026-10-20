import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  mockBackend,
  mockPhoneScreen,
  renderApp,
  TEST_NOW,
} from './stockPageTestKit.js';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
  localStorage.clear();
  mockPhoneScreen();
  mockBackend();
});

afterEach(() => {
  vi.useRealTimers();
});

function getCard(list: HTMLElement, name: string) {
  return within(list).getByRole('heading', { name }).closest('li')!;
}

// O Figma só tem a tela de computador. No celular (360px), cada produto
// vira um cartão; a ausência de rolagem lateral é conferida no navegador
// (veja o README), porque o jsdom não calcula o layout.
describe('Estoque no celular', () => {
  it('troca a tabela pelos cartões, com nome, código, estoque, situação e local', async () => {
    renderApp();

    const list = await screen.findByRole('list', { name: 'Estoque' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByRole('table', { hidden: true })).not.toBeVisible();

    const pilha = getCard(list, 'Pilha AA Alcalina 4un');
    expect(within(pilha).getByText('#EL-012')).toBeInTheDocument();
    expect(within(pilha).getByText('Crítico')).toBeInTheDocument();
    expect(within(pilha).getByText('04 un')).toBeInTheDocument();
    expect(within(pilha).getByText('-16 un p/ mín')).toBeInTheDocument();
    expect(
      within(pilha).getByText('Corredor A-02 • Gaveta 01 (Balcão)'),
    ).toBeInTheDocument();
    expect(
      within(pilha).getByRole('button', {
        name: 'Repor Pilha AA Alcalina 4un',
      }),
    ).toBeInTheDocument();
    expect(
      within(pilha).getByRole('button', {
        name: 'Ajuste de Pilha AA Alcalina 4un',
      }),
    ).toBeInTheDocument();

    const cafe = getCard(list, 'Café Especial Moído 500g');
    expect(within(cafe).getByText('Normal')).toBeInTheDocument();
    expect(
      within(cafe).getByRole('button', {
        name: 'Entrada de Café Especial Moído 500g',
      }),
    ).toBeInTheDocument();
  });

  it('os botões do cartão abrem o painel de movimentação, como na tabela', async () => {
    const { user } = renderApp();
    const list = await screen.findByRole('list', { name: 'Estoque' });

    await user.click(
      within(getCard(list, 'Pilha AA Alcalina 4un')).getByRole('button', {
        name: 'Ajuste de Pilha AA Alcalina 4un',
      }),
    );

    const panel = await screen.findByRole('dialog', {
      name: 'Nova Entrada & Movimentação',
    });
    expect(
      within(panel).getByRole('tab', { name: 'Ajuste Manual / Balanço' }),
    ).toHaveAttribute('aria-selected', 'true');
    // No celular o foco vai para o painel, e não para o código, para o
    // teclado não cobrir a tela ao abrir.
    expect(panel).toHaveFocus();
  });

  it('os filtros continuam valendo para os cartões', async () => {
    const { user } = renderApp();
    await screen.findByRole('list', { name: 'Estoque' });

    await user.click(screen.getByRole('button', { name: 'Críticos (1)' }));

    const list = screen.getByRole('list', { name: 'Estoque' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(
      within(list).getByRole('heading', { name: 'Pilha AA Alcalina 4un' }),
    ).toBeInTheDocument();
  });

  it('"Alterar mínimo" do ⋮ do cartão muda a situação do cartão na hora (#184)', async () => {
    const { user } = renderApp();
    const list = await screen.findByRole('list', { name: 'Estoque' });
    const cafe = getCard(list, 'Café Especial Moído 500g');
    expect(within(cafe).queryByText('Crítico')).not.toBeInTheDocument();

    await user.click(
      within(cafe).getByRole('button', {
        name: 'Mais ações de Café Especial Moído 500g',
      }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Alterar mínimo' }));
    const dialog = screen.getByRole('dialog', { name: 'Alterar mínimo' });
    const field = within(dialog).getByLabelText('Mínimo (un)');
    await user.clear(field);
    await user.type(field, '50{Enter}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(
      within(getCard(list, 'Café Especial Moído 500g')).getByText('Crítico'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Críticos (2)' }),
    ).toBeInTheDocument();
  });
});
