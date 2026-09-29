import { describe, expect, it } from 'vitest';
import { parsePriceToCents } from './productForm.js';

describe('parsePriceToCents', () => {
  it.each([
    ['19,90', 1990],
    ['R$ 1.234,56', 123456],
    ['10', 1000],
  ])('converts %s to cents', (value, expected) => {
    expect(parsePriceToCents(value)).toBe(expected);
  });
});
