import { describe, expect, it } from 'vitest';
import { toComparableText } from './comparableText.js';

describe('toComparableText', () => {
  it.each([
    ['Eletrônicos', 'eletronicos'],
    ['TÊNIS', 'tenis'],
    ['Açaí', 'acai'],
  ])('compara "%s" como "%s"', (text, expected) => {
    expect(toComparableText(text)).toBe(expected);
  });

  it('mantém o que não é acento', () => {
    expect(toComparableText('Café 100% (500g)')).toBe('cafe 100% (500g)');
  });
});
