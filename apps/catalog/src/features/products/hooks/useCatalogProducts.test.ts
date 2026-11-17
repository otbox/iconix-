import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CatalogProduct } from '../types.js';
import { useCatalogProducts } from './useCatalogProducts.js';

const products: CatalogProduct[] = [
  {
    isAvailable: true,
    id: '00000000-0000-4000-8000-000000000001',
    code: 'Y5ZQC',
    name: 'Casaco de Lã',
    category: 'Vestuário',
    collection: null,
    highlights: [],
    pixPrice: 8990,
    basePrice: 9889,
    description: null,
    imageUrl: null,
    images: [],
  },
];

function mockCatalogResponses() {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify(products))),
    );
}

describe('useCatalogProducts', () => {
  it('starts loading and then returns the catalog products', async () => {
    mockCatalogResponses();

    const { result } = renderHook(() => useCatalogProducts());

    expect(result.current.state).toEqual({ status: 'loading' });
    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'success', products }),
    );
  });

  // É o que permite à vitrine voltar na mesma posição de rolagem depois de
  // abrir um produto: ela já monta com os produtos, sem esqueleto.
  it('starts with the last loaded list when mounted again', async () => {
    mockCatalogResponses();
    const firstMount = renderHook(() => useCatalogProducts());
    await waitFor(() =>
      expect(firstMount.result.current.state.status).toBe('success'),
    );
    firstMount.unmount();

    const { result } = renderHook(() => useCatalogProducts());

    expect(result.current.state).toEqual({ status: 'success', products });
  });

  it('keeps showing the last list when a refresh fails', async () => {
    const fetchSpy = mockCatalogResponses();
    const firstMount = renderHook(() => useCatalogProducts());
    await waitFor(() =>
      expect(firstMount.result.current.state.status).toBe('success'),
    );
    firstMount.unmount();
    fetchSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const { result } = renderHook(() => useCatalogProducts());

    await waitFor(() => expect(consoleErrorSpy).toHaveBeenCalled());
    expect(result.current.state).toEqual({ status: 'success', products });
  });
});
