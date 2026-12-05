import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { FiadoPage } from './FiadoPage.js';
import { createFiadoBackend, makeFiado } from './fiadoTestBackend.js';

async function renderPage() {
  render(<FiadoPage />);
  return { user: userEvent.setup() };
}

describe('FiadoPage', () => {
  it('lista os pendentes com nome, valor, data e observação', async () => {
    createFiadoBackend([
      makeFiado({
        id: 'a',
        customerName: 'Seu João',
        amount: 1250,
        dueDate: '2026-11-30',
        note: 'Cigarro e café',
      }),
    ]);
    await renderPage();

    const item = within(await screen.findByRole('listitem'));
    expect(item.getByText('Seu João')).toBeInTheDocument();
    expect(item.getByText('R$ 12,50')).toBeInTheDocument();
    expect(item.getByText(/Para 30\/11\/2026/)).toBeInTheDocument();
    expect(item.getByText('Cigarro e café')).toBeInTheDocument();
  });

  it('cadastra com valor e data e o fiado aparece nos pendentes', async () => {
    const backend = createFiadoBackend();
    const { user } = await renderPage();
    await screen.findByText('Nenhum fiado pendente.');

    await user.type(screen.getByLabelText('Cliente'), 'Dona Maria');
    await user.type(screen.getByLabelText('Valor (R$)'), '45,90');
    const date = screen.getByLabelText('Data prevista');
    await user.clear(date);
    await user.type(date, '2026-11-25');
    await user.click(screen.getByRole('button', { name: 'Anotar fiado' }));

    expect(backend.posted).toEqual([
      {
        customerName: 'Dona Maria',
        amount: 4590,
        dueDate: '2026-11-25',
        note: null,
      },
    ]);
    expect(
      await within(await screen.findByRole('list')).findByText('Dona Maria'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Cliente')).toHaveValue('');
  });

  it('data passada e não pago aparece como "Atrasado"; hoje, "Vence hoje"', async () => {
    createFiadoBackend([
      makeFiado({ id: 'old', customerName: 'Atrasado', dueDate: '2026-11-10' }),
      makeFiado({ id: 'today', customerName: 'Hoje', dueDate: '2026-11-18' }),
    ]);
    await renderPage();

    const list = await screen.findByRole('list', { name: 'Fiados pendentes' });
    const [overdue, today] = within(list).getAllByRole('listitem');
    expect(
      within(overdue).getByText('Atrasado', { selector: 'span' }),
    ).toBeInTheDocument();
    expect(within(today).getByText('Vence hoje')).toBeInTheDocument();
    expect(screen.getByText('1 atrasado')).toBeInTheDocument();
  });

  it('marcar como pago tira o fiado dos pendentes', async () => {
    createFiadoBackend([makeFiado({ id: 'a', customerName: 'Seu João' })]);
    const { user } = await renderPage();

    await user.click(
      await screen.findByRole('button', {
        name: 'Marcar fiado de Seu João como pago',
      }),
    );

    expect(
      await screen.findByText('Nenhum fiado pendente.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Seu João pagou');
  });

  it('valor zero mostra o erro no campo e nada é enviado', async () => {
    const backend = createFiadoBackend();
    const { user } = await renderPage();
    await screen.findByText('Nenhum fiado pendente.');

    await user.type(screen.getByLabelText('Cliente'), 'Dona Maria');
    await user.type(screen.getByLabelText('Valor (R$)'), '0');
    await user.click(screen.getByRole('button', { name: 'Anotar fiado' }));

    expect(
      screen.getByText('O valor deve ser maior que zero.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Valor (R$)')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(backend.posted).toEqual([]);
  });

  it('backend fora: mostra o erro e "Tentar novamente" busca de novo', async () => {
    const backend = createFiadoBackend([], { failWith: 500 });
    const { user } = await renderPage();

    expect(
      await screen.findByText('Não foi possível carregar os fiados.'),
    ).toBeInTheDocument();

    backend.fetchSpy.mockRestore();
    createFiadoBackend([makeFiado({ id: 'a', customerName: 'Seu João' })]);
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await within(await screen.findByRole('list')).findByText('Seu João'),
    ).toBeInTheDocument();
  });

  it('mostra "Carregando fiados…" enquanto a lista não chega', async () => {
    createFiadoBackend();
    await renderPage();

    expect(screen.getByText('Carregando fiados…')).toBeInTheDocument();
    await screen.findByText('Nenhum fiado pendente.');
    expect(screen.queryByRole('list', { name: 'Fiados pendentes' })).toBeNull();
  });
});
