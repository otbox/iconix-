import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import { usePriceHistory } from './usePriceHistory.js';
import { useProductExtras } from './useProductExtras.js';

const CAFE: Product = {
  id: 'cafe',
  name: 'Café Especial Moído 500g',
  category: 'Alimentos',
  cashPrice: 3250,
  cardPrice: 3575,
  costPrice: 1850,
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

describe('usePriceHistory', () => {
  it('não busca nada sem produto aberto', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const { result } = renderHook(() => usePriceHistory(null));

    expect(result.current).toMatchObject({ loading: false, entries: [] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('carrega o histórico do produto aberto', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json([
        { cashPrice: 3250, costPrice: 1850, changedAt: CAFE.updatedAt },
      ]),
    );

    const { result } = renderHook(() => usePriceHistory(CAFE));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.entries).toEqual([
      { cashPrice: 3250, costPrice: 1850, changedAt: CAFE.updatedAt },
    ]);
  });

  it('avisa quando o histórico não carrega', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );

    const { result } = renderHook(() => usePriceHistory(CAFE));

    await waitFor(() =>
      expect(result.current.error).toBe(
        'Não foi possível carregar o histórico de preço.',
      ),
    );
  });
});
