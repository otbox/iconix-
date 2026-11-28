import { describe, expect, it } from 'vitest';
import {
  normalizeForSearch,
  rankByMostSearched,
} from './catalog-search.util.js';

function product(name: string, createdAt: string) {
  return { name, createdAt: new Date(createdAt) };
}

function names(products: { name: string }[]): string[] {
  return products.map(({ name }) => name);
}

describe('normalizeForSearch', () => {
  it('tira acento, passa para minúsculas e colapsa os espaços', () => {
    expect(normalizeForSearch('  Relógio   DIGITAL  ')).toBe('relogio digital');
  });

  it('devolve vazio para um termo só de espaços', () => {
    expect(normalizeForSearch('   ')).toBe('');
  });
});

describe('rankByMostSearched', () => {
  const watch = product('Relógio Digital', '2026-01-01');
  const speaker = product('Caixinha de Som BT', '2026-01-02');
  const coat = product('Casaco de Lã', '2026-01-03');
  const mouse = product('Mouse Simples', '2026-01-04');

  it('ordena do mais para o menos buscado', () => {
    const ranking = rankByMostSearched(
      [watch, speaker, coat],
      [
        { term: 'relogio', count: 2 },
        { term: 'som', count: 5 },
      ],
      3,
    );

    expect(names(ranking)).toEqual([
      'Caixinha de Som BT',
      'Relógio Digital',
      'Casaco de Lã',
    ]);
  });

  it('soma os termos que o nome do produto contém', () => {
    const ranking = rankByMostSearched(
      [watch, speaker],
      [
        { term: 'relogio', count: 2 },
        { term: 'digital', count: 2 },
        { term: 'som', count: 3 },
      ],
      2,
    );

    expect(names(ranking)).toEqual(['Relógio Digital', 'Caixinha de Som BT']);
  });

  it('completa com os produtos mais recentes quando faltam buscas', () => {
    const ranking = rankByMostSearched(
      [watch, speaker, coat, mouse],
      [{ term: 'relogio', count: 1 }],
      3,
    );

    expect(names(ranking)).toEqual([
      'Relógio Digital',
      'Mouse Simples',
      'Casaco de Lã',
    ]);
  });

  it('sem buscas, devolve os produtos mais recentes até o limite', () => {
    expect(names(rankByMostSearched([watch, speaker, coat], [], 2))).toEqual([
      'Casaco de Lã',
      'Caixinha de Som BT',
    ]);
  });

  it('ignora termos que não aparecem em nenhum nome', () => {
    expect(
      names(rankByMostSearched([watch], [{ term: 'perfume', count: 9 }], 2)),
    ).toEqual(['Relógio Digital']);
  });

  it('devolve lista vazia quando não há produtos', () => {
    expect(rankByMostSearched([], [{ term: 'som', count: 1 }], 2)).toEqual([]);
  });
});
