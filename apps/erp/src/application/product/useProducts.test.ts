import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import * as productApi from '../../infrastructure/api/productApi.js';
import { useProducts } from './useProducts.js';

function product(
  id: string,
  createdAt: string,
  overrides: Partial<Product> = {},
): Product {
  return {
    id,
    name: id,
    category: 'Outros',
    sellingPrice: 100,
    costPrice: 0,
    description: null,
    imageUrl: 'http://example.com/p.png',
    imageKey: 'p.png',
    isActiveInCatalog: true,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

describe('useProducts', () => {
  it('orders products by createdAt descending (most recent first)', async () => {
    vi.spyOn(productApi, 'fetchProducts').mockResolvedValue([
      product('old', '2026-01-01T00:00:00.000Z'),
      product('new', '2026-03-01T00:00:00.000Z'),
      product('mid', '2026-02-01T00:00:00.000Z'),
    ]);

    const { result } = renderHook(() => useProducts());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.products.map((p) => p.id)).toEqual([
      'new',
      'mid',
      'old',
    ]);
  });
});
