import { describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from './backendApi.js';
import { createProduct } from './productApi.js';

describe('createProduct', () => {
  it('envia multipart com os preços em centavos e omite o que ficou vazio', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ id: 'product-id' }, { status: 201 }));
    const image = new File(['foto'], 'cafe.jpg', { type: 'image/jpeg' });

    await expect(
      createProduct({
        name: 'Café',
        category: 'Alimentos',
        cashPrice: 1990,
        cardPrice: 2190,
        costPrice: 1250,
        image,
      }),
    ).resolves.toEqual({ id: 'product-id' });

    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${BACKEND_BASE_PATH}/api/v1/products`);
    expect(init?.method).toBe('POST');
    // Sem Content-Type: o navegador põe o do multipart, com o boundary.
    expect(init?.headers).toBeUndefined();
    const body = init?.body as FormData;
    expect(body.get('cashPrice')).toBe('1990');
    expect(body.get('cardPrice')).toBe('2190');
    expect(body.get('costPrice')).toBe('1250');
    expect(body.has('description')).toBe(false);
    expect(body.get('image')).toBeInstanceOf(File);
  });
});
