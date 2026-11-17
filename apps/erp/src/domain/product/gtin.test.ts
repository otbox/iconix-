import { describe, expect, it } from 'vitest';
import { hasGtinFormat, isValidGtin } from './gtin.js';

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

  it('recusa letras e tamanhos fora do padrão', () => {
    expect(isValidGtin('789103348102A')).toBe(false);
    expect(isValidGtin('1234567')).toBe(false);
    expect(isValidGtin('12345678901')).toBe(false);
  });
});

describe('hasGtinFormat', () => {
  it('olha só os dígitos e o tamanho, sem o verificador', () => {
    expect(hasGtinFormat('7891033481023')).toBe(true);
    expect(hasGtinFormat('789103348102A')).toBe(false);
    expect(hasGtinFormat('123456789')).toBe(false);
  });
});
