import { describe, expect, it } from 'vitest';
import { EXAMPLE_PRODUCTS } from '../../infrastructure/api/provisional/exampleProducts.js';
import { findProductByCode, searchProducts } from './productSearch.js';

const skus = (products: { sku: string }[]) => products.map(({ sku }) => sku);

describe('searchProducts', () => {
  it('acha pelo nome, sem diferenciar acentos e maiúsculas', () => {
    expect(skus(searchProducts(EXAMPLE_PRODUCTS, 'pilha'))).toEqual(['EL-012']);
    expect(skus(searchProducts(EXAMPLE_PRODUCTS, 'CAFE'))).toEqual(['AL-402']);
    expect(skus(searchProducts(EXAMPLE_PRODUCTS, 'trico'))).toEqual(['TR-108']);
  });

  it('aceita as palavras em qualquer ordem', () => {
    expect(skus(searchProducts(EXAMPLE_PRODUCTS, 'bt som'))).toEqual([
      'EL-890',
    ]);
  });

  it('acha pelo SKU, com ou sem "#", e por parte do EAN', () => {
    expect(skus(searchProducts(EXAMPLE_PRODUCTS, '#EL-012'))).toEqual([
      'EL-012',
    ]);
    expect(skus(searchProducts(EXAMPLE_PRODUCTS, 'el-'))).toEqual([
      'EL-890',
      'EL-012',
    ]);
    expect(skus(searchProducts(EXAMPLE_PRODUCTS, '78910334'))).toEqual([
      'EL-012',
    ]);
  });

  it('não devolve nada com a busca vazia', () => {
    expect(searchProducts(EXAMPLE_PRODUCTS, '  ')).toEqual([]);
  });
});

describe('findProductByCode', () => {
  it('acha o produto pelo EAN completo, como o leitor manda', () => {
    expect(findProductByCode(EXAMPLE_PRODUCTS, '7891033481023')?.sku).toBe(
      'EL-012',
    );
  });

  it('acha pelo SKU completo', () => {
    expect(findProductByCode(EXAMPLE_PRODUCTS, '#ac-304')?.sku).toBe('AC-304');
  });

  it('não acha com parte do código', () => {
    expect(findProductByCode(EXAMPLE_PRODUCTS, '7891033')).toBeUndefined();
    expect(findProductByCode(EXAMPLE_PRODUCTS, '')).toBeUndefined();
  });
});
