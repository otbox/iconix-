import { describe, expect, it } from 'vitest';
import { isValidGtin } from './gtin.util.js';

describe('isValidGtin', () => {
  it('aceita EAN-13, EAN-8, UPC-A e GTIN-14 com o verificador certo', () => {
    expect(isValidGtin('7891033481026')).toBe(true);
    expect(isValidGtin('96385074')).toBe(true);
    expect(isValidGtin('036000291452')).toBe(true);
    expect(isValidGtin('10012345678902')).toBe(true);
  });

  it('recusa o verificador errado', () => {
    expect(isValidGtin('7891033481023')).toBe(false);
  });

  it('recusa letras, espaços e tamanhos fora do padrão', () => {
    expect(isValidGtin('789103348102A')).toBe(false);
    expect(isValidGtin(' 7891033481026')).toBe(false);
    expect(isValidGtin('1234567')).toBe(false);
    expect(isValidGtin('12345678901')).toBe(false);
    expect(isValidGtin('')).toBe(false);
  });
});
