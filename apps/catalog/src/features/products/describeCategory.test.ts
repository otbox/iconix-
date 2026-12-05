import { describe, expect, it } from 'vitest';
import { describeCategory } from './describeCategory.js';

describe('describeCategory', () => {
  it('joins the category and the collection', () => {
    expect(
      describeCategory({
        category: 'Vestuário',
        collection: 'Coleção Inverno',
      }),
    ).toBe('Vestuário • Coleção Inverno');
  });

  it('shows only the category without a collection', () => {
    expect(describeCategory({ category: 'Vestuário', collection: null })).toBe(
      'Vestuário',
    );
  });

  it('treats an empty collection as none', () => {
    expect(describeCategory({ category: 'Vestuário', collection: '' })).toBe(
      'Vestuário',
    );
  });
});
