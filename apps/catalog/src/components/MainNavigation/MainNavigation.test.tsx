import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { MainNavigation } from './MainNavigation.js';

function renderNavigation(cartItemCount: number) {
  render(
    <MemoryRouter>
      <MainNavigation cartItemCount={cartItemCount} />
    </MemoryRouter>,
  );
}

describe('MainNavigation', () => {
  it('shows only the tabs that open a finished page', () => {
    renderNavigation(0);

    // Lista da US-16 (#188), conferida com o Figma v2 sem a aba Perfil, que
    // não tem tela. A mesma navegação vira a barra de abas no celular e fica
    // no header no computador, então os itens são os mesmos nos dois.
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      ['Início', 'Categorias', 'Carrinho'],
    );
  });

  it('shows no badge while the cart is empty', () => {
    renderNavigation(0);

    const cartLink = screen.getByRole('link', { name: 'Carrinho' });
    expect(cartLink).toHaveTextContent(/^Carrinho$/);
  });

  it.each([
    [1, '1', 'Carrinho, 1 item'],
    [3, '3', 'Carrinho, 3 itens'],
    [9, '9', 'Carrinho, 9 itens'],
    [12, '9+', 'Carrinho, 12 itens'],
  ])(
    'shows %i products as "%s" and announces "%s"',
    (count, badgeText, accessibleName) => {
      renderNavigation(count);

      const cartLink = screen.getByRole('link', { name: accessibleName });
      expect(within(cartLink).getByText(badgeText)).toHaveAttribute(
        'aria-hidden',
        'true',
      );
    },
  );

  it.each(['Início', 'Categorias'])(
    'shows no badge on the %s link',
    (label) => {
      renderNavigation(2);

      // O nome exato prova que não há texto oculto; o conteúdo, que não há selo.
      expect(screen.getByRole('link', { name: label })).toHaveTextContent(
        new RegExp(`^${label}$`),
      );
    },
  );
});
