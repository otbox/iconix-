import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALL_PRODUCTS,
  getProductRows,
  mockBackend,
  renderStockPage,
  TEST_NOW,
} from './stockPageTestKit.js';

// Pilha AA em "Energia"; Caixinha de Som e Mouse Pad em "Acessórios PC" e
// "Áudio"; o resto dos Eletrônicos fica sem subcategoria.
const SUBCATEGORY_OF: Record<string, { id: string; name: string }> = {
  pilha: { id: 's-energia', name: 'Energia' },
  caixinha: { id: 's-audio', name: 'Áudio' },
  'mouse-pad': { id: 's-pc', name: 'Acessórios PC' },
};

const PRODUCTS = ALL_PRODUCTS.map((product) => {
  const subcategory = SUBCATEGORY_OF[product.id];
  return subcategory
    ? {
        ...product,
        subcategoryId: subcategory.id,
        subcategory: subcategory.name,
      }
    : product;
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEST_NOW);
  localStorage.clear();
  mockBackend(PRODUCTS);
});

afterEach(() => {
  vi.useRealTimers();
});

function productNames() {
  return getProductRows().map((row) =>
    within(row)
      .getByRole('checkbox')
      .getAttribute('aria-label')!
      .replace('Selecionar ', ''),
  );
}

describe('Estoque — filtro por subcategoria', () => {
  it('a subcategoria só aparece depois de escolher a categoria', async () => {
    const { user } = await renderStockPage();
    expect(
      screen.queryByRole('combobox', { name: 'Subcategoria:' }),
    ).not.toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Categoria:' }),
      'Eletrônicos',
    );

    const select = screen.getByRole('combobox', { name: 'Subcategoria:' });
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Todas', 'Acessórios PC', 'Áudio', 'Energia']);
  });

  it('com o par categoria + subcategoria, o estoque mostra só os dele', async () => {
    const { user } = await renderStockPage();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Categoria:' }),
      'Eletrônicos',
    );

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Subcategoria:' }),
      'Áudio',
    );

    expect(productNames()).toEqual(['Caixinha de Som BT']);
  });

  it('trocar a categoria tira o filtro de subcategoria', async () => {
    const { user } = await renderStockPage();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Categoria:' }),
      'Eletrônicos',
    );
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Subcategoria:' }),
      'Energia',
    );

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Categoria:' }),
      'Papelaria',
    );

    expect(
      screen.queryByRole('combobox', { name: 'Subcategoria:' }),
    ).not.toBeInTheDocument();
    expect(productNames()).toHaveLength(6);
    expect(productNames().every((name) => name.startsWith('Caderno'))).toBe(
      true,
    );
  });
});
