import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import { BACKEND_BASE_PATH } from '../../infrastructure/api/backendApi.js';
import { createFigmaStockBackend } from '../../testing/figmaStockBackend.js';
import { useStock } from './useStock.js';

const PILHA: Product = {
  id: 'pilha',
  name: 'Pilha AA Alcalina 4un',
  category: 'Eletrônicos',
  cashPrice: 1590,
  cardPrice: 1749,
  costPrice: 820,
  description: null,
  imageUrl: 'http://localhost:9000/pilha.jpg',
  code: 'K7P2Q',
  barcode: null,
  imageKey: 'pilha.jpg',
  isActiveInCatalog: true,
  createdAt: '2026-10-01T12:00:00.000Z',
  updatedAt: '2026-10-01T12:00:00.000Z',
};

// Backend falso: o cadastro de produtos e o módulo de estoque com os dados
// do Figma (a Pilha AA com 4 un. e mínimo 20).
function backendWithFigmaStock() {
  const stock = createFigmaStockBackend(() => [PILHA]);
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      if (method === 'GET' && path === '/api/v1/products') {
        return Response.json([PILHA]);
      }
      const stockResponse = stock.handle(method, path, init?.body);
      if (stockResponse) return stockResponse;
      return Response.json(
        { statusCode: 404, message: `Cannot ${method} ${path}` },
        { status: 404 },
      );
    });
}

beforeEach(() => {
  localStorage.clear();
});

describe('useStock', () => {
  it('carrega o estoque, os indicadores, os fornecedores e os locais', async () => {
    backendWithFigmaStock();

    const { result } = renderHook(() => useStock());

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.itemsByProductId.get('pilha')?.currentStock).toBe(4);
    expect(result.current.summary?.critical).toBe(1);
    expect(result.current.suppliers.length).toBeGreaterThan(0);
    expect(result.current.locations.length).toBeGreaterThan(0);
  });

  it('registra a entrada e atualiza a linha e os indicadores', async () => {
    backendWithFigmaStock();
    const { result } = renderHook(() => useStock());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.registerMovement>>;
    await act(async () => {
      outcome = await result.current.registerMovement({
        productId: 'pilha',
        type: 'purchase',
        quantity: 56,
        date: '2026-10-05',
        supplierId: 'distrib-eletrica',
        invoiceNumber: '004812',
      });
    });

    expect(outcome!).toMatchObject({
      status: 'saved',
      item: { currentStock: 60 },
    });
    expect(result.current.itemsByProductId.get('pilha')?.currentStock).toBe(60);
    await waitFor(() => expect(result.current.summary?.critical).toBe(0));
  });

  it('confere a quantidade antes de enviar', async () => {
    const fetchSpy = backendWithFigmaStock();
    const { result } = renderHook(() => useStock());
    await waitFor(() => expect(result.current.loading).toBe(false));
    fetchSpy.mockClear();

    const outcome = await result.current.registerMovement({
      productId: 'pilha',
      type: 'adjustment',
      quantity: 5,
      date: '2026-10-05',
    });

    expect(outcome).toEqual({
      status: 'error',
      message: 'O ajuste não pode tirar mais do que o estoque atual (4 un).',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('avisa quando o estoque não carrega', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );

    const { result } = renderHook(() => useStock());

    await waitFor(() =>
      expect(result.current.error).toBe('Não foi possível carregar o estoque.'),
    );
    expect(result.current.items).toEqual([]);
  });

  it('avisa a falta de conexão ao registrar', async () => {
    const fetchSpy = backendWithFigmaStock();
    const { result } = renderHook(() => useStock());
    await waitFor(() => expect(result.current.loading).toBe(false));
    fetchSpy.mockRejectedValue(new TypeError('Failed to fetch'));

    let outcome: Awaited<ReturnType<typeof result.current.registerMovement>>;
    await act(async () => {
      outcome = await result.current.registerMovement({
        productId: 'pilha',
        type: 'purchase',
        quantity: 10,
        date: '2026-10-05',
      });
    });

    expect(outcome!).toEqual({
      status: 'error',
      message:
        'Não foi possível falar com o servidor. Confira a internet e tente novamente.',
    });
  });
});
