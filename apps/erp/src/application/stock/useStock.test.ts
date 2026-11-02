import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from '../../infrastructure/api/backendApi.js';
import { useStock } from './useStock.js';

// Backend falso com o estado em memória: a entrada muda o estoque, e os
// indicadores seguem o estoque, como no servidor.
function fakeBackend(minStock = 20) {
  let currentStock = 4;
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const path = String(input).replace(BACKEND_BASE_PATH, '');
      const method = init?.method ?? 'GET';
      const item = () => ({
        productId: 'pilha',
        currentStock,
        minStock,
        idealStock: 60,
        unit: 'un',
        locationId: 'corredores',
        location: 'Corredores',
        sublocation: null,
        lastEntry: null,
      });
      if (method === 'GET' && path === '/api/v1/stock') {
        return Response.json([item()]);
      }
      if (method === 'GET' && path === '/api/v1/stock/locations') {
        return Response.json([{ id: 'corredores', name: 'Corredores' }]);
      }
      if (method === 'GET' && path === '/api/v1/stock/summary') {
        return Response.json({
          critical: currentStock < minStock ? 1 : 0,
          todayEntries: { units: 0, invoiceNumbers: [] },
          inventoryAccuracy: null,
          lastCountAt: null,
          lastInventoryAt: null,
        });
      }
      if (method === 'POST' && path === '/api/v1/stock/movements') {
        const body = JSON.parse(String(init?.body));
        currentStock += body.quantity;
        return Response.json(item(), { status: 201 });
      }
      return Response.json(
        { statusCode: 404, message: `Cannot ${method} ${path}` },
        { status: 404 },
      );
    });
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('useStock', () => {
  it('carrega o estoque, os locais e os indicadores', async () => {
    fakeBackend();

    const { result } = renderHook(() => useStock());

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.itemsByProductId.get('pilha')?.currentStock).toBe(4);
    expect(result.current.summary?.critical).toBe(1);
    // Sem as rotas, nenhuma lista de exemplo (#258).
    expect(result.current.suppliers).toEqual([]);
    expect(result.current.locations).toEqual([]);
  });

  it('registra a entrada e atualiza a linha e os indicadores', async () => {
    fakeBackend();
    const { result } = renderHook(() => useStock());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.registerMovement>>;
    await act(async () => {
      outcome = await result.current.registerMovement({
        productId: 'pilha',
        type: 'purchase',
        quantity: 56,
        date: '2026-10-05',
        supplierName: 'Distrib. Elétrica',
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
    const fetchSpy = fakeBackend();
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
    const fetchSpy = fakeBackend();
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
