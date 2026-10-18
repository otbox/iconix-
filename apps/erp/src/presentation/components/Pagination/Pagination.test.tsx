import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { getPageItems } from './pageItems.js';
import { PageSizeSelect, Pagination } from './Pagination.js';

describe('getPageItems', () => {
  it('mostra todas as páginas até 7', () => {
    expect(getPageItems(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(getPageItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('acima disso, mostra "1 2 3 … 24" como no Figma', () => {
    expect(getPageItems(1, 24)).toEqual([1, 2, 3, 'ellipsis', 24]);
    expect(getPageItems(10, 24)).toEqual([
      1,
      'ellipsis',
      9,
      10,
      11,
      'ellipsis',
      24,
    ]);
    expect(getPageItems(24, 24)).toEqual([1, 'ellipsis', 22, 23, 24]);
  });

  it('não usa reticências no lugar de uma página só', () => {
    expect(getPageItems(4, 24)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 24]);
    expect(getPageItems(21, 24)).toEqual([1, 'ellipsis', 20, 21, 22, 23, 24]);
  });
});

describe('Pagination', () => {
  it('marca a página atual e troca de página', async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={1} totalPages={24} onPageChange={onPageChange} />);

    const nav = screen.getByRole('navigation', { name: 'Paginação' });
    expect(
      within(nav).getByRole('button', { name: 'Página 1' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(nav).getByRole('button', { name: 'Anterior' }),
    ).toBeDisabled();
    expect(nav).toHaveTextContent('…');

    await userEvent.click(
      within(nav).getByRole('button', { name: 'Página 24' }),
    );
    await userEvent.click(within(nav).getByRole('button', { name: 'Próxima' }));
    expect(onPageChange.mock.calls).toEqual([[24], [2]]);
  });

  it('com setas, como na tela de Estoque, cada uma tem nome', () => {
    render(
      <Pagination
        page={24}
        totalPages={24}
        onPageChange={() => {}}
        controls="arrows"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Página anterior' }),
    ).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Próxima página' }),
    ).toBeDisabled();
  });

  it('não aparece com uma página só', () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} onPageChange={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('PageSizeSelect', () => {
  it('escolhe os itens por página pelo rótulo "Itens por pág"', async () => {
    const onChange = vi.fn();
    render(
      <PageSizeSelect value={15} options={[15, 30, 60]} onChange={onChange} />,
    );

    const select = screen.getByRole('combobox', { name: 'Itens por pág:' });
    expect(select).toHaveValue('15');
    await userEvent.selectOptions(select, '30');
    expect(onChange).toHaveBeenCalledWith(30);
  });
});
