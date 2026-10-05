import { describe, expect, it } from 'vitest';
import { cleanCategoryName, findSimilarCategory } from './categoryName.js';

describe('findSimilarCategory', () => {
  const categories = ['Tênis', 'Higiene e Beleza', 'Alimentos'];

  it.each(['Tenis', 'TÊNIS', 'tênis', '  tenis  '])(
    'acha "Tênis" quando digitam %s',
    (name) => {
      expect(findSimilarCategory(name, categories)).toBe('Tênis');
    },
  );

  it('ignora espaços repetidos entre as palavras', () => {
    expect(findSimilarCategory('higiene  e   beleza', categories)).toBe(
      'Higiene e Beleza',
    );
  });

  it('não confunde nomes diferentes', () => {
    expect(findSimilarCategory('Tênis de mesa', categories)).toBeUndefined();
    expect(findSimilarCategory('Alimento', categories)).toBeUndefined();
  });
});

describe('cleanCategoryName', () => {
  it('tira os espaços das pontas e junta os repetidos, sem mexer na grafia', () => {
    expect(cleanCategoryName('  Moda   Praia ')).toBe('Moda Praia');
  });
});
