import { describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from './backendApi.js';
import { createCategory, fetchCategories } from './categoryApi.js';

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
});
