import { describe, expect, it } from 'vitest';
import {
  normalizeCategory,
  PRODUCT_CATEGORIES,
} from './product-categories.constant.js';

describe('normalizeCategory', () => {
  it('retorna a categoria canônica para uma correspondência exata', () => {
    expect(normalizeCategory('Alimentos')).toBe('Alimentos');
  });

  it('normaliza espaços e diferenças de maiúsculas/minúsculas', () => {
    expect(normalizeCategory('  alimentos  ')).toBe('Alimentos');
    expect(normalizeCategory('ALIMENTOS')).toBe('Alimentos');
  });

  it('retorna undefined para uma categoria que não existe na lista', () => {
    expect(normalizeCategory('Categoria Inexistente')).toBeUndefined();
  });

  it('contém apenas valores únicos', () => {
    expect(new Set(PRODUCT_CATEGORIES).size).toBe(PRODUCT_CATEGORIES.length);
  });
});
