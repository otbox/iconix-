import { describe, expect, it } from 'vitest';
import { encodeProductCode } from './product-code.util.js';

describe('encodeProductCode', () => {
  it('gera um código curto, só com maiúsculas e dígitos sem ambiguidade', () => {
    expect(encodeProductCode(1)).toMatch(/^[A-HJKMNP-Z2-9]{5,}$/);
  });

  it('é sempre o mesmo para o mesmo número e diferente entre números', () => {
    const codes = Array.from({ length: 1000 }, (_, i) =>
      encodeProductCode(i + 1),
    );
    expect(encodeProductCode(1)).toBe(codes[0]);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('não deixa ver a sequência: números vizinhos dão códigos sem relação', () => {
    expect(encodeProductCode(2)).not.toBe(encodeProductCode(1));
    expect(encodeProductCode(2).slice(0, 3)).not.toBe(
      encodeProductCode(1).slice(0, 3),
    );
  });
});
