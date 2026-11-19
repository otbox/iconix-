import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { getRecordedSearches, mockBackend } from '../../../test/mockBackend.js';
import { useCatalogFilters } from './useCatalogFilters.js';

// O hook roda dentro de um router de memória, como na vitrine, para dar para
// navegar (link com ?busca=, "voltar" do navegador).
function renderFilters(initialPath = '/') {
  let router!: ReturnType<typeof createMemoryRouter>;
  const hook = renderHook(() => useCatalogFilters(), {
    wrapper: ({ children }: { children: ReactNode }) => {
      router ??= createMemoryRouter([{ path: '/', element: children }], {
        initialEntries: [initialPath],
      });
      return <RouterProvider router={router} />;
    },
  });
  return { ...hook, router };
}

describe('useCatalogFilters: registro da busca', () => {
  it('envia o termo confirmado uma única vez, sem os espaços das pontas', async () => {
    const fetchSpy = mockBackend();
    const { result } = renderFilters();

    await act(async () => result.current.search('  Relógio  '));

    expect(getRecordedSearches(fetchSpy)).toEqual(['Relógio']);
  });

  it('envia de novo a cada nova confirmação', async () => {
    const fetchSpy = mockBackend();
    const { result } = renderFilters();

    await act(async () => result.current.search('som'));
    await act(async () => result.current.search('casaco'));

    expect(getRecordedSearches(fetchSpy)).toEqual(['som', 'casaco']);
  });

  it('não envia busca vazia (limpar a busca)', async () => {
    const fetchSpy = mockBackend();
    const { result } = renderFilters('/?busca=som');

    await act(async () => result.current.search('   '));
    await act(async () => result.current.clearFilters());

    expect(getRecordedSearches(fetchSpy)).toEqual([]);
  });

  it('não envia ao abrir um link com ?busca= nem ao voltar pelo histórico', async () => {
    const fetchSpy = mockBackend();
    const { result, router } = renderFilters('/?busca=som');
    expect(result.current.searchTerm).toBe('som');

    await act(async () => result.current.search('casaco'));
    await act(() => router.navigate(-1));

    expect(result.current.searchTerm).toBe('som');
    expect(getRecordedSearches(fetchSpy)).toEqual(['casaco']);
  });

  it('aplica a busca mesmo quando o registro falha', async () => {
    mockBackend({ searches: new TypeError('Failed to fetch') });
    const { result, router } = renderFilters();

    await act(async () => result.current.search('som'));

    expect(router.state.location.search).toBe('?busca=som');
    expect(result.current.searchTerm).toBe('som');
  });

  it('não espera a resposta do registro para aplicar a busca', async () => {
    const fetchSpy = mockBackend();
    fetchSpy.mockReturnValue(new Promise(() => {}));
    const { result, router } = renderFilters();

    await act(async () => result.current.search('som'));

    expect(router.state.location.search).toBe('?busca=som');
  });
});
