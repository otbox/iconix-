import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendRequestError } from '../../infrastructure/api/backendApi.js';
import { updateProduct } from '../../infrastructure/api/productApi.js';
import { useBulkPriceUpdate, type PriceChange } from './useBulkPriceUpdate.js';

vi.mock('../../infrastructure/api/productApi.js', () => ({
  updateProduct: vi.fn(),
}));

const CHANGES: PriceChange[] = [
  { productId: 'cafe', productName: 'Café', cashPrice: 3575 },
  { productId: 'pilha', productName: 'Pilha AA', cashPrice: 1749 },
  { productId: 'cha', productName: 'Chá', cashPrice: 990 },
];

beforeEach(() => {
  vi.mocked(updateProduct)
    .mockReset()
    .mockResolvedValue({} as never);
});

describe('useBulkPriceUpdate', () => {
  it('salva cada preço pelo PATCH do produto, só com o preço de venda', async () => {
    const { result } = renderHook(() => useBulkPriceUpdate());

    let outcome: Awaited<ReturnType<typeof result.current.apply>>;
    await act(async () => {
      outcome = await result.current.apply(CHANGES);
    });

    expect(updateProduct).toHaveBeenCalledTimes(3);
    expect(updateProduct).toHaveBeenCalledWith('cafe', { cashPrice: 3575 });
    expect(updateProduct).toHaveBeenCalledWith('pilha', { cashPrice: 1749 });
    expect(outcome!).toEqual({ saved: CHANGES, failed: [] });
    expect(result.current).toMatchObject({ saving: false, done: 3 });
  });

  it('continua depois de uma falha e diz o motivo de cada uma', async () => {
    vi.mocked(updateProduct)
      .mockResolvedValueOnce({} as never)
      .mockRejectedValueOnce(
        new BackendRequestError(404, '/api/v1/products/pilha'),
      )
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { result } = renderHook(() => useBulkPriceUpdate());

    let outcome: Awaited<ReturnType<typeof result.current.apply>>;
    await act(async () => {
      outcome = await result.current.apply(CHANGES);
    });

    expect(outcome!.saved).toEqual([CHANGES[0]]);
    expect(outcome!.failed).toEqual([
      { change: CHANGES[1], reason: 'produto excluído' },
      { change: CHANGES[2], reason: 'sem conexão com o servidor' },
    ]);
  });
});
