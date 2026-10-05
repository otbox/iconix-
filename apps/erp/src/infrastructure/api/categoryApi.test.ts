import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH, BackendRequestError } from './backendApi.js';
import { createCategory, fetchCategories } from './categoryApi.js';

// Resposta do NestJS para uma rota que ainda não existe (antes da #92).
function missingRoute(method: string) {
  return Response.json(
    {
      statusCode: 404,
      message: `Cannot ${method} /api/v1/categories`,
      error: 'Not Found',
    },
    { status: 404 },
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe('categorias com a rota da #92', () => {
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
    // Com a rota de verdade, nada fica guardado no navegador.
    expect(localStorage.length).toBe(0);
  });

  it('repassa os outros erros do backend', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ message: 'erro' }, { status: 500 }),
    );

    await expect(fetchCategories()).rejects.toMatchObject({ status: 500 });
  });
});

describe('categorias provisórias, enquanto a rota responde 404', () => {
  it('usa a lista fixa que o cadastro de produto aceita hoje', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(missingRoute('GET'));

    const categories = await fetchCategories();

    expect(categories).toContain('Alimentos');
    expect(categories).toContain('Higiene e Beleza');
  });

  it('guarda a criada no navegador e a mostra na próxima lista', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) =>
      missingRoute(init?.method ?? 'GET'),
    );

    await expect(createCategory('Tênis')).resolves.toBe('Tênis');

    const categories = await fetchCategories();
    expect(categories).toContain('Tênis');
    expect(categories).toContain('Alimentos');
  });

  it('segue só com a lista fixa se o que foi guardado estiver estragado', async () => {
    localStorage.setItem('iconix.erp.categoriasProvisorias', '{quebrado');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(missingRoute('GET'));

    const categories = await fetchCategories();

    expect(categories).toContain('Alimentos');
  });

  it('outra falha do POST não guarda a categoria no navegador', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ message: 'erro' }, { status: 500 }),
    );

    await expect(createCategory('Tênis')).rejects.toBeInstanceOf(
      BackendRequestError,
    );
    expect(localStorage.length).toBe(0);
  });
});
