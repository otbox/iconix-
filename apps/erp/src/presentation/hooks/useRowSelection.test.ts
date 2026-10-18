import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useRowSelection } from './useRowSelection.js';

describe('useRowSelection', () => {
  it('marca e desmarca linhas, contando as marcadas', () => {
    const { result } = renderHook(() => useRowSelection(['a', 'b', 'c']));

    act(() => result.current.toggle('a'));
    act(() => result.current.toggle('c'));
    expect(result.current.selectedIds).toEqual(['a', 'c']);
    expect(result.current.count).toBe(2);
    expect(result.current.isSelected('a')).toBe(true);
    expect(result.current.pageState).toBe('some');

    act(() => result.current.toggle('a'));
    expect(result.current.selectedIds).toEqual(['c']);
  });

  it('a caixa do cabeçalho marca todas as linhas da página e depois desmarca', () => {
    const { result } = renderHook(() => useRowSelection(['a', 'b']));

    act(() => result.current.togglePage());
    expect(result.current.pageState).toBe('all');
    expect(result.current.count).toBe(2);

    act(() => result.current.togglePage());
    expect(result.current.pageState).toBe('none');
    expect(result.current.count).toBe(0);
  });

  it('guarda a marcação ao trocar de página', () => {
    const { result, rerender } = renderHook(
      ({ page }) => useRowSelection(page),
      { initialProps: { page: ['a', 'b'] } },
    );

    act(() => result.current.togglePage());
    rerender({ page: ['c', 'd'] });
    expect(result.current.pageState).toBe('none');
    act(() => result.current.toggle('c'));

    expect(result.current.selectedIds).toEqual(['a', 'b', 'c']);
  });

  it('com a lista toda, uma linha que saiu dela deixa de contar', () => {
    const { result, rerender } = renderHook(
      ({ all }) => useRowSelection(all, all),
      { initialProps: { all: ['a', 'b'] } },
    );

    act(() => result.current.togglePage());
    rerender({ all: ['b'] });

    expect(result.current.selectedIds).toEqual(['b']);
    expect(result.current.count).toBe(1);
  });

  it('limpa a marcação depois de uma ação em lote', () => {
    const { result } = renderHook(() => useRowSelection([1, 2]));

    act(() => result.current.togglePage());
    act(() => result.current.clear());

    expect(result.current.count).toBe(0);
  });
});
