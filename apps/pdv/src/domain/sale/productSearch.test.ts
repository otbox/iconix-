import { describe, expect, it } from 'vitest';
import { EXAMPLE_PRODUCTS } from '../../infrastructure/api/provisional/exampleProducts.js';
import {
  findProductByCode,
  looksLikeBarcode,
  searchProducts,
} from './productSearch.js';

const codes = (products: { code: string }[]) =>
  products.map(({ code }) => code);

describe('searchProducts', () => {
  it('acha pelo nome, sem diferenciar acentos e maiúsculas', () => {
    expect(codes(searchProducts(EXAMPLE_PRODUCTS, 'pilha'))).toEqual([
      'EL-012',
    ]);
    expect(codes(searchProducts(EXAMPLE_PRODUCTS, 'CAFE'))).toEqual(['AL-402']);
    expect(codes(searchProducts(EXAMPLE_PRODUCTS, 'trico'))).toEqual([
      'TR-108',
    ]);
  });

  it('aceita as palavras em qualquer ordem', () => {
    expect(codes(searchProducts(EXAMPLE_PRODUCTS, 'bt som'))).toEqual([
      'EL-890',
    ]);
  });

  it('acha pelo código, com ou sem "#", e por parte do EAN', () => {
    expect(codes(searchProducts(EXAMPLE_PRODUCTS, '#EL-012'))).toEqual([
      'EL-012',
    ]);
    expect(codes(searchProducts(EXAMPLE_PRODUCTS, 'el-'))).toEqual([
      'EL-890',
      'EL-012',
    ]);
    expect(codes(searchProducts(EXAMPLE_PRODUCTS, '78910334'))).toEqual([
      'EL-012',
    ]);
  });

  it('não devolve nada com a busca vazia', () => {
    expect(searchProducts(EXAMPLE_PRODUCTS, '  ')).toEqual([]);
  });
});

describe('findProductByCode', () => {
  it('acha o produto pelo EAN completo, como o leitor manda', () => {
    expect(findProductByCode(EXAMPLE_PRODUCTS, '7891033481023')?.code).toBe(
      'EL-012',
    );
  });

  it('acha pelo código completo', () => {
    expect(findProductByCode(EXAMPLE_PRODUCTS, '#ac-304')?.code).toBe('AC-304');
  });

  it('não acha com parte do código', () => {
    expect(findProductByCode(EXAMPLE_PRODUCTS, '7891033')).toBeUndefined();
    expect(findProductByCode(EXAMPLE_PRODUCTS, '')).toBeUndefined();
  });
});

describe('looksLikeBarcode', () => {
  it('reconhece de EAN-8 a GTIN-14, só com dígitos', () => {
    expect(looksLikeBarcode('78910334')).toBe(true);
    expect(looksLikeBarcode(' 7891033481023 ')).toBe(true);
    expect(looksLikeBarcode('17891033481020')).toBe(true);
  });

  it('não confunde com nome, código interno ou número curto', () => {
    expect(looksLikeBarcode('7891033')).toBe(false);
    expect(looksLikeBarcode('178910334810201')).toBe(false);
    expect(looksLikeBarcode('EL-012')).toBe(false);
    expect(looksLikeBarcode('pilha 4un')).toBe(false);
  });
});
