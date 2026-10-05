import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CategoryFilter } from './CategoryFilter.js';

describe('CategoryFilter', () => {
  it('shows "Todos" first, then the categories in the order received', () => {
    render(
      <CategoryFilter
        categories={['Roupas', 'Eletrônicos', 'Bijuterias', 'Relógios']}
        selectedCategory={null}
        onSelectCategory={vi.fn()}
      />,
    );

    const filter = screen.getByRole('group', { name: 'Filtrar por categoria' });
    expect(
      within(filter)
        .getAllByRole('button')
        .map((chip) => chip.textContent),
    ).toEqual(['Todos', 'Roupas', 'Eletrônicos', 'Bijuterias', 'Relógios']);
    expect(
      within(filter).getByRole('button', { name: 'Todos' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('marks the selected category as pressed', () => {
    render(
      <CategoryFilter
        categories={['Roupas', 'Eletrônicos']}
        selectedCategory="Eletrônicos"
        onSelectCategory={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Eletrônicos' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('can be used with the keyboard', async () => {
    const user = userEvent.setup();
    const onSelectCategory = vi.fn();
    render(
      <CategoryFilter
        categories={['Roupas', 'Eletrônicos']}
        selectedCategory={null}
        onSelectCategory={onSelectCategory}
      />,
    );

    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Eletrônicos' })).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(onSelectCategory).toHaveBeenCalledWith('Eletrônicos');
  });
});
