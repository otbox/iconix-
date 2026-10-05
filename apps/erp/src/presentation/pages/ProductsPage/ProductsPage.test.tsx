import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProducts } from '../../../infrastructure/api/productApi.js';
import { ProductsPage } from './ProductsPage.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  fetchProducts: vi.fn(),
  createProduct: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(fetchProducts).mockReset().mockResolvedValue([]);
});

describe('ProductsPage — Novo Produto', () => {
  it('abre o formulário com o foco nele e devolve o foco ao botão ao fechar', async () => {
    const user = userEvent.setup();
    render(<ProductsPage />);
    const newProductButton = screen.getByRole('button', {
      name: /Novo Produto/,
    });

    await user.click(newProductButton);

    const dialog = screen.getByRole('dialog', { name: 'Novo Produto' });
    expect(dialog).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(newProductButton).toHaveFocus();
  });
});
