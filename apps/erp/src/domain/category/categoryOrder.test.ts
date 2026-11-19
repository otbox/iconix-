import { describe, expect, it } from 'vitest';
import {
  getPositionChanges,
  hasSameOrder,
  moveCategory,
  type PositionedCategory,
  sortByDisplayOrder,
} from './categoryOrder.js';

function category(name: string, position: number | null): PositionedCategory {
  return { id: `id-${name}`, name, position };
}

function names(categories: PositionedCategory[]) {
  return categories.map(({ name }) => name);
}

describe('sortByDisplayOrder', () => {
  it('posição primeiro e, no fim, as sem posição em ordem alfabética', () => {
    const sorted = sortByDisplayOrder([
      category('Tênis', null),
      category('Bebidas', 1),
      category('Áudio', null),
      category('Cabos', 0),
    ]);

    expect(names(sorted)).toEqual(['Cabos', 'Bebidas', 'Áudio', 'Tênis']);
  });
});

describe('moveCategory', () => {
  const list = ['A', 'B', 'C'];

  it('sobe e desce trocando com a vizinha', () => {
    expect(moveCategory(list, 2, -1)).toEqual(['A', 'C', 'B']);
    expect(moveCategory(list, 0, 1)).toEqual(['B', 'A', 'C']);
  });

  it('não passa da primeira nem da última', () => {
    expect(moveCategory(list, 0, -1)).toBe(list);
    expect(moveCategory(list, 2, 1)).toBe(list);
  });
});

describe('hasSameOrder', () => {
  it('compara pela sequência de ids', () => {
    const a = category('A', null);
    const b = category('B', null);
    expect(hasSameOrder([a, b], [a, b])).toBe(true);
    expect(hasSameOrder([a, b], [b, a])).toBe(false);
  });
});

describe('getPositionChanges', () => {
  it('A, B, C sem posição, C sobe para o topo: só C ganha a posição 0', () => {
    const [a, b, c] = ['A', 'B', 'C'].map((name) => category(name, null));

    expect(getPositionChanges([c, a, b])).toEqual([{ id: c.id, position: 0 }]);
  });

  it('com posições, envia só as que mudaram de lugar', () => {
    const a = category('A', 0);
    const b = category('B', 1);
    const c = category('C', 2);
    const d = category('D', 3);

    expect(getPositionChanges([a, c, b, d])).toEqual([
      { id: c.id, position: 1 },
      { id: b.id, position: 2 },
    ]);
  });

  it('nada muda quando a lista já está na ordem salva', () => {
    const list = [category('A', 0), category('B', null), category('C', null)];

    expect(getPositionChanges(list)).toEqual([]);
  });

  it('a sem posição fora da ordem alfabética ganha posição', () => {
    const a = category('A', 0);
    const b = category('B', null);
    const c = category('C', null);

    // C passou para antes de B: C ganha posição; B, sozinho no fim, continua
    // sem posição e o catálogo já o põe depois de C.
    expect(getPositionChanges([a, c, b])).toEqual([{ id: c.id, position: 1 }]);
  });

  it('a com posição que desce para o fim ganha a última posição', () => {
    const a = category('A', 0);
    const x = category('X', null);
    const y = category('Y', null);

    expect(getPositionChanges([x, y, a])).toEqual([
      { id: x.id, position: 0 },
      { id: y.id, position: 1 },
      { id: a.id, position: 2 },
    ]);
  });
});
