import { describe, expect, it } from 'vitest';
import { sortCategories } from './categoryOrder.js';

describe('sortCategories', () => {
  it('follows the order of the Figma chips', () => {
    expect(
      sortCategories(['Relógios', 'Bijuterias', 'Eletrônicos', 'Roupas']),
    ).toEqual(['Roupas', 'Eletrônicos', 'Bijuterias', 'Relógios']);
  });

  // Categorias do enum do backend (PRODUCT_CATEGORIES) que o Figma não usa.
  it('puts the categories outside the Figma order at the end, alphabetically', () => {
    expect(
      sortCategories(['Vestuário', 'Relógios', 'Alimentos', 'Eletrônicos']),
    ).toEqual(['Eletrônicos', 'Relógios', 'Alimentos', 'Vestuário']);
  });
});
