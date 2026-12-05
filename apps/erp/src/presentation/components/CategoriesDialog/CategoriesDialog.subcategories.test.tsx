import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import {
  createSubcategory,
  deleteSubcategory,
  fetchCategoryList,
  renameSubcategory,
} from '../../../infrastructure/api/categoryApi.js';
import { CategoriesDialog } from './CategoriesDialog.js';

vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  fetchCategoryList: vi.fn(),
  createCategoryRecord: vi.fn(),
  deleteCategory: vi.fn(),
  createSubcategory: vi.fn(),
  renameSubcategory: vi.fn(),
  deleteSubcategory: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(fetchCategoryList)
    .mockReset()
    .mockResolvedValue([
      {
        id: 'c1',
        name: 'Cabos',
        subcategories: [
          { id: 's1', name: 'Samsung' },
          { id: 's2', name: 'Type-C' },
        ],
      },
      { id: 'c2', name: 'Perfumes', subcategories: [] },
    ]);
  vi.mocked(createSubcategory).mockReset();
  vi.mocked(renameSubcategory).mockReset();
  vi.mocked(deleteSubcategory).mockReset().mockResolvedValue();
});

async function openSubcategoriesOf(category: string, count: number) {
  const user = userEvent.setup();
  render(<CategoriesDialog onClose={() => {}} />);
  await screen.findByRole('list', { name: 'Categorias cadastradas' });
  const toggle = screen
    .getAllByRole('button', { name: `Subcategorias (${count})` })
    .find((button) => button.parentElement?.textContent?.startsWith(category))!;
  await user.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  return { user };
}

function subcategoryNames(category: string) {
  const list = screen.getByRole('list', {
    name: `Subcategorias de ${category}`,
  });
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.firstChild?.textContent);
}

describe('CategoriesDialog — subcategorias', () => {
  it('mostra as subcategorias da categoria aberta', async () => {
    await openSubcategoriesOf('Cabos', 2);

    expect(subcategoryNames('Cabos')).toEqual(['Samsung', 'Type-C']);
  });

  it('cria uma subcategoria na categoria e a põe na lista em ordem', async () => {
    vi.mocked(createSubcategory).mockResolvedValue({
      id: 's3',
      name: 'iPhone',
    });
    const { user } = await openSubcategoriesOf('Cabos', 2);

    await user.type(
      screen.getByLabelText('Nova subcategoria em Cabos'),
      '  iPhone {Enter}',
    );

    expect(createSubcategory).toHaveBeenCalledWith('c1', 'iPhone');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Subcategoria "iPhone" criada em Cabos.',
    );
    expect(subcategoryNames('Cabos')).toEqual(['iPhone', 'Samsung', 'Type-C']);
    expect(
      screen.getByRole('button', { name: 'Subcategorias (3)' }),
    ).toBeInTheDocument();
  });

  it('renomeia a subcategoria', async () => {
    vi.mocked(renameSubcategory).mockResolvedValue({
      id: 's2',
      name: 'USB-C',
    });
    const { user } = await openSubcategoriesOf('Cabos', 2);

    await user.click(
      screen.getByRole('button', { name: 'Renomear subcategoria Type-C' }),
    );
    const input = screen.getByLabelText('Novo nome de Type-C');
    await user.clear(input);
    await user.type(input, 'USB-C{Enter}');

    expect(renameSubcategory).toHaveBeenCalledWith('c1', 's2', 'USB-C');
    expect(subcategoryNames('Cabos')).toEqual(['Samsung', 'USB-C']);
  });

  it('avisa do nome repetido na mesma categoria sem chamar o backend', async () => {
    const { user } = await openSubcategoriesOf('Cabos', 2);

    await user.type(
      screen.getByLabelText('Nova subcategoria em Cabos'),
      'samsung{Enter}',
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe a subcategoria "Samsung" em Cabos.',
    );
    expect(createSubcategory).not.toHaveBeenCalled();
  });

  it('mostra a recusa do backend ao excluir subcategoria em uso', async () => {
    vi.mocked(deleteSubcategory).mockRejectedValue(
      new BackendRequestError(
        409,
        '/api/v1/categories/c1/subcategories/s1',
        'Não é possível excluir "Samsung": 2 produtos usam essa subcategoria.',
      ),
    );
    const { user } = await openSubcategoriesOf('Cabos', 2);

    await user.click(
      screen.getByRole('button', { name: 'Excluir subcategoria Samsung' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '2 produtos usam essa subcategoria',
    );
    expect(subcategoryNames('Cabos')).toEqual(['Samsung', 'Type-C']);
  });

  it('categoria sem subcategoria mostra o aviso e o campo de criar', async () => {
    await openSubcategoriesOf('Perfumes', 0);

    expect(screen.getByText('Nenhuma subcategoria ainda.')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Nova subcategoria em Perfumes'),
    ).toBeInTheDocument();
  });
});
