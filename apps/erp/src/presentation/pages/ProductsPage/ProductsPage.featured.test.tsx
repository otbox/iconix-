import { MemoryRouter } from 'react-router';
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductsPage } from './ProductsPage.js';
import {
  CAFE,
  mockProductsBackend,
  PILHA,
  TRICO,
} from './productsTestBackend.js';

// Selo "Destaque" na linha de Produtos & Preços (#217).

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ProductsPage — selo de destaque', () => {
  it('mostra "Destaque" só na linha dos produtos em destaque', async () => {
    mockProductsBackend({
      products: [{ ...CAFE, isFeatured: true }, PILHA, TRICO],
    });

    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );

    const cafeRow = await screen.findByRole('row', { name: /Café/ });
    expect(within(cafeRow).getByText('Destaque')).toBeInTheDocument();
    for (const name of [/Pilha AA/, /Tricô/]) {
      expect(
        within(screen.getByRole('row', { name })).queryByText('Destaque'),
      ).not.toBeInTheDocument();
    }
  });
});
