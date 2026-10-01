import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchBar } from './SearchBar.js';

describe('SearchBar', () => {
  it('renders a labelled search field showing the current term', () => {
    render(<SearchBar searchTerm="relógio" onSearch={vi.fn()} />);

    expect(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
    ).toHaveValue('relógio');
  });

  it('sends the typed term when the search is submitted', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<SearchBar searchTerm="" onSearch={onSearch} />);

    await user.type(screen.getByRole('searchbox'), 'caixinha{Enter}');

    expect(onSearch).toHaveBeenCalledWith('caixinha');
  });

  it('clears the search as soon as the field is emptied', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<SearchBar searchTerm="som" onSearch={onSearch} />);

    await user.clear(screen.getByRole('searchbox'));

    expect(onSearch).toHaveBeenCalledWith('');
  });
});
