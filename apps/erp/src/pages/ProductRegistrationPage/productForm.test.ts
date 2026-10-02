import { describe, expect, it } from 'vitest';
import { parsePriceToCents } from './productForm.js';

describe('parsePriceToCents', () => {
  it.each([
    ['19,90', 1990],
    ['R$ 1.234,56', 123456],
    ['10', 1000],
    ['0,00', 0],
  ])('converts %s to cents', (value, expected) => {
    expect(parsePriceToCents(value)).toBe(expected);
  });

  it.each(['', ' ', '-1,00', '19.90', '1e3', '1,999', 'abc', '21474836,48'])(
    'rejects invalid money: %s',
    (value) => {
      expect(parsePriceToCents(value)).toBeUndefined();
    },
  );
});
