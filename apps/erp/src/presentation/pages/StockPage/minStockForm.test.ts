import { describe, expect, it } from 'vitest';
import { parseMinStock } from './minStockForm.js';

describe('parseMinStock', () => {
  it('aceita inteiros a partir de zero, com espaços em volta', () => {
    expect(parseMinStock('12')).toBe(12);
    expect(parseMinStock(' 5 ')).toBe(5);
    expect(parseMinStock('0')).toBe(0);
    expect(parseMinStock('007')).toBe(7);
  });

  it.each([
    '',
    '   ',
    '-3',
    '2,5',
    '2.5',
    '1e3',
    'dez',
    '99999999999999999999',
  ])('recusa "%s"', (text) => {
    expect(parseMinStock(text)).toBeNull();
  });
});
