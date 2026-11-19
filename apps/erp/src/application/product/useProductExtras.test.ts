import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import { useProductExtras } from './useProductExtras.js';

const CAFE: Product = {
  id: 'cafe',
  name: 'Café Especial Moído 500g',
  category: 'Alimentos',
  subcategoryId: null,
  subcategory: null,
  basePrice: 3575,
  pixDiscountPercent: 9.09,
  pixDiscountAmount: 325,
  pixPrice: 3250,
  costPrice: 1850,
  minStock: 0,
  description: null,
  imageUrl: 'http://localhost:9000/cafe.jpg',
  code: 'K7P2Q',
  barcode: null,
  imageKey: 'cafe.jpg',
  isActiveInCatalog: true,
  createdAt: '2026-10-01T12:00:00.000Z',
  updatedAt: '2026-10-01T12:00:00.000Z',
};

describe('useProductExtras', () => {
  it('monta os campos extras de cada produto pelo id', () => {
    // A marca e o Mais Vendido como o backend vai mandar no produto.
    const fromBackend = {
      ...CAFE,
      brand: 'Fazenda Caparaó',
      isBestSeller: true,
    } as Product;

    const { result } = renderHook(() => useProductExtras([fromBackend]));

    expect(result.current.extrasById.get('cafe')).toMatchObject({
      brand: 'Fazenda Caparaó',
      isBestSeller: true,
    });
  });

  it('não dá marca nem Mais Vendido de exemplo pelo nome do produto (#280)', () => {
    const { result } = renderHook(() => useProductExtras([CAFE]));

    expect(result.current.extrasById.get('cafe')).toEqual({
      brand: null,
      variant: null,
      originalPrice: null,
      isBestSeller: false,
    });
  });
});
