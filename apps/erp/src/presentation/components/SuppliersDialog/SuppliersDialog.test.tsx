import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import {
  createSupplier,
  fetchSuppliers,
  updateSupplier,
} from '../../../infrastructure/api/supplierApi.js';
import { SuppliersDialog } from './SuppliersDialog.js';

vi.mock('../../../infrastructure/api/supplierApi.js', () => ({
  fetchSuppliers: vi.fn(),
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
}));

const TORRA = { id: 'sup-torra', name: 'Torrefação', phone: '(27) 3333-0000' };

beforeEach(() => {
  vi.mocked(fetchSuppliers).mockReset().mockResolvedValue([TORRA]);
  vi.mocked(createSupplier).mockReset();
  vi.mocked(updateSupplier).mockReset();
});

async function renderDialog() {
  const user = userEvent.setup();
  render(<SuppliersDialog onClose={vi.fn()} />);
  const list = await screen.findByRole('list', {
    name: 'Fornecedores cadastrados',
  });
  return { user, list };
}

describe('SuppliersDialog', () => {
  it('lista os fornecedores com o telefone', async () => {
    const { list } = await renderDialog();
    expect(within(list).getByText('Torrefação')).toBeInTheDocument();
    expect(within(list).getByText('(27) 3333-0000')).toBeInTheDocument();
  });

  it('cadastra o fornecedor sem telefone e ele entra na lista', async () => {
    vi.mocked(createSupplier).mockResolvedValue({
      id: 'sup-eletro',
      name: 'Eletro Atacado',
      phone: null,
    });
    const { user, list } = await renderDialog();

    await user.type(screen.getByLabelText('Nome'), ' Eletro Atacado ');
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(createSupplier).toHaveBeenCalledWith({
      name: 'Eletro Atacado',
      phone: null,
    });
    expect(await within(list).findByText('Eletro Atacado')).toBeInTheDocument();
    expect(within(list).getByText('Sem telefone')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Fornecedor "Eletro Atacado" cadastrado.',
    );
    expect(screen.getByLabelText('Nome')).toHaveValue('');
  });

  it('altera o telefone de um fornecedor da lista', async () => {
    vi.mocked(updateSupplier).mockResolvedValue({
      ...TORRA,
      phone: '(27) 98888-7777',
    });
    const { user, list } = await renderDialog();

    await user.click(
      screen.getByRole('button', { name: 'Alterar fornecedor Torrefação' }),
    );
    expect(screen.getByLabelText('Nome')).toHaveValue('Torrefação');
    const phone = screen.getByLabelText('Telefone (opcional)');
    await user.clear(phone);
    await user.type(phone, '(27) 98888-7777');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(updateSupplier).toHaveBeenCalledWith('sup-torra', {
      name: 'Torrefação',
      phone: '(27) 98888-7777',
    });
    expect(
      await within(list).findByText('(27) 98888-7777'),
    ).toBeInTheDocument();
  });

  it('nome vazio não é enviado e marca o campo', async () => {
    const { user } = await renderDialog();

    await user.type(
      screen.getByLabelText('Telefone (opcional)'),
      '27999990000',
    );
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(createSupplier).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nome')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(
      screen.getByText('Informe o nome do fornecedor.'),
    ).toBeInTheDocument();
  });

  it('mostra a recusa do servidor e mantém o que foi digitado', async () => {
    vi.mocked(createSupplier).mockRejectedValue(
      new BackendRequestError(
        400,
        '/api/v1/suppliers',
        'name não pode ficar vazio.',
      ),
    );
    const { user } = await renderDialog();

    await user.type(screen.getByLabelText('Nome'), 'X');
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O servidor recusou o fornecedor: name não pode ficar vazio.',
    );
    expect(screen.getByLabelText('Nome')).toHaveValue('X');
  });

  it('erro ao carregar oferece "Tentar novamente"', async () => {
    vi.mocked(fetchSuppliers)
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce([TORRA]);
    const user = userEvent.setup();
    render(<SuppliersDialog onClose={vi.fn()} />);

    await user.click(
      await screen.findByRole('button', { name: 'Tentar novamente' }),
    );
    await waitFor(() =>
      expect(screen.getByText('Torrefação')).toBeInTheDocument(),
    );
  });
});
