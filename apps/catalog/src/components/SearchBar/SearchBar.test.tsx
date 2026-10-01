import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SearchBar } from './SearchBar.js';

describe('SearchBar', () => {
  it('renders a labelled search field', () => {
    render(<SearchBar />);

    expect(
      screen.getByRole('searchbox', { name: 'Buscar produto' }),
    ).toBeInTheDocument();
  });

  it('does not reload the page when the search is submitted', () => {
    render(<SearchBar />);

    // fireEvent retorna false quando o handler chama preventDefault().
    const wasDefaultAllowed = fireEvent.submit(screen.getByRole('search'));

    expect(wasDefaultAllowed).toBe(false);
  });
});
