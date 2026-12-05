import { describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from './backendApi.js';
import {
  createCategory,
  createSubcategory,
  deleteCategory,
  deleteSubcategory,
  fetchCategories,
  fetchCategoryList,
  fetchPositionedCategories,
  updateCategoryPosition,
  renameSubcategory,
} from './categoryApi.js';

describe('categorias', () => {
  it('lista os nomes devolvidos pelo backend', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json([
        { id: '1', name: 'Tênis' },
        { id: '2', name: 'Perfumes' },
      ]),
    );

    await expect(fetchCategories()).resolves.toEqual(['Tênis', 'Perfumes']);
    expect(fetchSpy.mock.calls[0][0]).toBe(
      `${BACKEND_BASE_PATH}/api/v1/categories`,
    );
  });

  it('cria pelo POST em JSON e devolve o nome guardado', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        Response.json({ id: '3', name: 'Bijuterias' }, { status: 201 }),
      );

    await expect(createCategory('Bijuterias')).resolves.toBe('Bijuterias');

    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${BACKEND_BASE_PATH}/api/v1/categories`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({ name: 'Bijuterias' });
  });

  it('repassa os erros do backend', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ message: 'erro' }, { status: 500 }),
    );

    await expect(fetchCategories()).rejects.toMatchObject({ status: 500 });
  });

  it('lista as categorias com o id e as subcategorias', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json([
        { id: '1', name: 'Tênis', createdAt: '2026-10-01' },
        {
          id: '2',
          name: 'Cabos',
          subcategories: [{ id: 's1', name: 'Type-C', categoryId: '2' }],
        },
      ]),
    );

    await expect(fetchCategoryList()).resolves.toEqual([
      { id: '1', name: 'Tênis', subcategories: [] },
      { id: '2', name: 'Cabos', subcategories: [{ id: 's1', name: 'Type-C' }] },
    ]);
  });

  it('cria, renomeia e exclui subcategoria na rota da categoria', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        Response.json({ id: 's1', name: 'Type-C' }, { status: 201 }),
      )
      .mockResolvedValueOnce(Response.json({ id: 's1', name: 'USB-C' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(createSubcategory('c1', 'Type-C')).resolves.toEqual({
      id: 's1',
      name: 'Type-C',
    });
    await expect(renameSubcategory('c1', 's1', 'USB-C')).resolves.toEqual({
      id: 's1',
      name: 'USB-C',
    });
    await deleteSubcategory('c1', 's1');

    const base = `${BACKEND_BASE_PATH}/api/v1/categories/c1/subcategories`;
    expect(
      fetchSpy.mock.calls.map(([url, init]) => [url, init?.method]),
    ).toEqual([
      [base, 'POST'],
      [`${base}/s1`, 'PATCH'],
      [`${base}/s1`, 'DELETE'],
    ]);
    expect(JSON.parse(fetchSpy.mock.calls[1][1]?.body as string)).toEqual({
      name: 'USB-C',
    });
  });

  it('exclui pelo DELETE com o id na rota', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }));

    await deleteCategory('abc-123');

    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${BACKEND_BASE_PATH}/api/v1/categories/abc-123`);
    expect(init?.method).toBe('DELETE');
  });

  it('repassa a recusa de excluir categoria em uso', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json(
        {
          message:
            'Não é possível excluir "Tênis": 1 produto usa essa categoria.',
        },
        { status: 409 },
      ),
    );

    await expect(deleteCategory('1')).rejects.toMatchObject({
      status: 409,
      message: 'Não é possível excluir "Tênis": 1 produto usa essa categoria.',
    });
  });

  it('lista as categorias com a posição (ausente vira null)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json([
        { id: '1', name: 'Cabos', position: 0 },
        { id: '2', name: 'Tênis' },
      ]),
    );

    await expect(fetchPositionedCategories()).resolves.toEqual([
      { id: '1', name: 'Cabos', position: 0 },
      { id: '2', name: 'Tênis', position: null },
    ]);
  });

  it('muda a posição pelo PATCH com o id na rota', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ id: 'abc-123', position: 2 }));

    await updateCategoryPosition('abc-123', 2);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${BACKEND_BASE_PATH}/api/v1/categories/abc-123`);
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(init?.body as string)).toEqual({ position: 2 });
  });
});
