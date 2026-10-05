import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as productApi from '../../infrastructure/api/productApi.js';
import { useUpdateProduct } from './useUpdateProduct.js';

describe('useUpdateProduct', () => {
  it('updates a product and returns true on success', async () => {
    vi.spyOn(productApi, 'updateProduct').mockResolvedValue({
      id: 'prod-1',
      name: 'Café',
      category: 'Alimentos',
      sellingPrice: 2590,
      costPrice: 900,
      description: null,
      imageUrl: 'http://example.com/cafe.png',
      imageKey: 'cafe.png',
      isActiveInCatalog: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });

    const { result } = renderHook(() => useUpdateProduct());

    let ok = false;
    await act(async () => {
      ok = await result.current.update('prod-1', {
        sellingPrice: 2590,
        isActiveInCatalog: false,
      });
    });

    expect(ok).toBe(true);
    expect(result.current.error).toBeNull();
    expect(productApi.updateProduct).toHaveBeenCalledWith('prod-1', {
      sellingPrice: 2590,
      isActiveInCatalog: false,
    });
  });

  it('returns false and sets error when update fails', async () => {
    vi.spyOn(productApi, 'updateProduct').mockRejectedValue(new Error('fail'));

    const { result } = renderHook(() => useUpdateProduct());

    let ok = true;
    await act(async () => {
      ok = await result.current.update('prod-1', { isActiveInCatalog: false });
    });

    expect(ok).toBe(false);
    expect(result.current.error).toMatch(/atualizar produto/i);
  });
});
