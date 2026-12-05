import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import {
  createCategoryRecord,
  deleteCategory,
  fetchCategoryList,
} from '../../../infrastructure/api/categoryApi.js';
import { CategoriesDialog } from './CategoriesDialog.js';

vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  fetchCategoryList: vi.fn(),
  createCategoryRecord: vi.fn(),
  deleteCategory: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(fetchCategoryList)
    .mockReset()
    .mockResolvedValue([
      { id: '2', name: 'Tênis', subcategories: [] },
      { id: '1', name: 'Bebidas', subcategories: [] },
    ]);
  vi.mocked(createCategoryRecord).mockReset();
  vi.mocked(deleteCategory).mockReset().mockResolvedValue();
});

async function renderDialog() {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<CategoriesDialog onClose={onClose} />);
  const list = await screen.findByRole('list', {
    name: 'Categorias cadastradas',
  });
  return { user, onClose, list };
}

function names(list: HTMLElement) {
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.firstChild?.textContent);
}

describe('CategoriesDialog', () => {
  it('lista as categorias em ordem alfabética', async () => {
    const { list } = await renderDialog();

    expect(names(list)).toEqual(['Bebidas', 'Tênis']);
    expect(screen.getByLabelText('Nova categoria')).toHaveFocus();
  });

  it('cria uma categoria e a coloca na lista', async () => {
    vi.mocked(createCategoryRecord).mockResolvedValue({
      id: '3',
      name: 'Bijuterias',
      subcategories: [],
    });
    const { user, list } = await renderDialog();

    await user.type(
      screen.getByLabelText('Nova categoria'),
      '  Bijuterias {Enter}',
    );

    expect(createCategoryRecord).toHaveBeenCalledWith('Bijuterias');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Categoria "Bijuterias" criada.',
    );
    expect(names(list)).toEqual(['Bebidas', 'Bijuterias', 'Tênis']);
    expect(screen.getByLabelText('Nova categoria')).toHaveValue('');
  });

  it('avisa do nome repetido sem chamar o backend', async () => {
    const { user } = await renderDialog();

    await user.type(screen.getByLabelText('Nova categoria'), 'tenis{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe a categoria "Tênis".',
    );
    expect(createCategoryRecord).not.toHaveBeenCalled();
  });

  it('exclui a categoria sem produtos', async () => {
    const { user, list } = await renderDialog();

    await user.click(
      screen.getByRole('button', { name: 'Excluir categoria Bebidas' }),
    );

    expect(deleteCategory).toHaveBeenCalledWith('1');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Categoria "Bebidas" excluída.',
    );
    expect(names(list)).toEqual(['Tênis']);
    expect(screen.getByLabelText('Nova categoria')).toHaveFocus();
  });

  it('mostra a recusa do backend quando algum produto usa a categoria', async () => {
    vi.mocked(deleteCategory).mockRejectedValue(
      new BackendRequestError(
        409,
        '/api/v1/categories/2',
        'Não é possível excluir "Tênis": 2 produtos usam essa categoria. Troque a categoria deles antes de excluir.',
      ),
    );
    const { user, list } = await renderDialog();

    await user.click(
      screen.getByRole('button', { name: 'Excluir categoria Tênis' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '2 produtos usam essa categoria',
    );
    expect(names(list)).toEqual(['Bebidas', 'Tênis']);
  });

  it('tira da lista a categoria que já tinha sido excluída', async () => {
    vi.mocked(deleteCategory).mockRejectedValue(
      new BackendRequestError(404, '/api/v1/categories/1'),
    );
    const { user, list } = await renderDialog();

    await user.click(
      screen.getByRole('button', { name: 'Excluir categoria Bebidas' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Categoria "Bebidas" excluída.',
    );
    expect(names(list)).toEqual(['Tênis']);
  });

  it('fecha pelo "Fechar"', async () => {
    const { user, onClose } = await renderDialog();

    await user.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(onClose).toHaveBeenCalledOnce();
  });
});
