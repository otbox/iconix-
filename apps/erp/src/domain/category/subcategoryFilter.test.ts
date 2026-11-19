import { describe, expect, it } from 'vitest';
import {
  matchesCategoryFilter,
  subcategoryOptionsOf,
} from './subcategoryFilter.js';

const products = [
  { category: 'Cabos', subcategoryId: 's-typec', subcategory: 'Type-C' },
  { category: 'Cabos', subcategoryId: 's-iphone', subcategory: 'iPhone' },
  { category: 'Cabos', subcategoryId: 's-typec', subcategory: 'Type-C' },
  { category: 'Cabos', subcategoryId: null, subcategory: null },
  { category: 'Capas', subcategoryId: 's-silicone', subcategory: 'Silicone' },
];

describe('subcategoryOptionsOf', () => {
  it('lista as subcategorias usadas na categoria, sem repetir e em ordem', () => {
    expect(subcategoryOptionsOf(products, 'Cabos')).toEqual([
      { id: 's-iphone', name: 'iPhone' },
      { id: 's-typec', name: 'Type-C' },
    ]);
  });

  it('não tem opções sem categoria escolhida ou sem subcategoria nela', () => {
    expect(subcategoryOptionsOf(products, '')).toEqual([]);
    expect(subcategoryOptionsOf(products, 'Perfumes')).toEqual([]);
  });
});

describe('matchesCategoryFilter', () => {
  it('só a categoria: entram também os produtos sem subcategoria', () => {
    expect(
      products.filter((p) => matchesCategoryFilter(p, 'Cabos', '')),
    ).toHaveLength(4);
  });

  it('categoria + subcategoria: só os produtos do par', () => {
    const matched = products.filter((p) =>
      matchesCategoryFilter(p, 'Cabos', 's-typec'),
    );
    expect(matched).toHaveLength(2);
    expect(matched.every((p) => p.subcategoryId === 's-typec')).toBe(true);
  });

  it('sem filtro, todos passam', () => {
    expect(
      products.filter((p) => matchesCategoryFilter(p, '', '')),
    ).toHaveLength(products.length);
  });

  it('subcategoria de outra categoria não acha nada', () => {
    expect(
      products.filter((p) => matchesCategoryFilter(p, 'Capas', 's-typec')),
    ).toHaveLength(0);
  });
});
