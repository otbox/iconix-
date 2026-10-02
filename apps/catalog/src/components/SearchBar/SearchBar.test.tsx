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

  it('keeps what was typed after erasing while the URL catches up', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const { rerender } = render(
      <SearchBar searchTerm="som" onSearch={onSearch} />,
    );
    const searchField = screen.getByRole('searchbox');

    await user.clear(searchField);
    await user.type(searchField, 'mouse');
    // Só agora a URL (e a prop) refletem a busca limpa.
    rerender(<SearchBar searchTerm="" onSearch={onSearch} />);

    expect(searchField).toHaveValue('mouse');
  });

  it('follows the URL when the search changes from outside', () => {
    const { rerender } = render(
      <SearchBar searchTerm="som" onSearch={vi.fn()} />,
    );

    rerender(<SearchBar searchTerm="" onSearch={vi.fn()} />);

    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('clears the search as soon as the field is emptied', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<SearchBar searchTerm="som" onSearch={onSearch} />);

    await user.clear(screen.getByRole('searchbox'));

    expect(onSearch).toHaveBeenCalledWith('');
  });
});
