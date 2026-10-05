import { describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from './backendApi.js';
import { updateProduct } from './productApi.js';

describe('updateProduct', () => {
  it('sends PATCH with editable fields including isActiveInCatalog', async () => {
    const product = {
      id: 'product-id',
      name: 'Café',
      category: 'Alimentos' as const,
      sellingPrice: 2490,
      costPrice: 1000,
      description: 'Torrado',
      imageUrl: 'http://localhost:9000/iconix-product-images/cafe.png',
      imageKey: 'cafe.png',
      isActiveInCatalog: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json(product, { status: 200 }));

    await expect(
      updateProduct('product-id', {
        name: 'Café',
        category: 'Alimentos',
        sellingPrice: 2490,
        costPrice: 1000,
        description: 'Torrado',
        isActiveInCatalog: false,
      }),
    ).resolves.toMatchObject(product);

    expect(fetchSpy).toHaveBeenCalledWith(
      `${BACKEND_BASE_PATH}/api/v1/products/product-id`,
      expect.objectContaining({ method: 'PATCH' }),
    );

    const body = fetchSpy.mock.calls[0]?.[1]?.body as FormData;
    expect(body.get('name')).toBe('Café');
    expect(body.get('sellingPrice')).toBe('2490');
    expect(body.get('isActiveInCatalog')).toBe('false');
    expect(body.has('image')).toBe(false);
  });

  it('includes a new image only when provided', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json(
        {
          id: 'product-id',
          name: 'Café',
          category: 'Alimentos',
          sellingPrice: 1990,
          costPrice: 0,
          description: null,
          imageUrl: 'http://localhost:9000/iconix-product-images/novo.png',
          imageKey: 'novo.png',
          isActiveInCatalog: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        },
        { status: 200 },
      ),
    );

    const image = new File(['img'], 'novo.png', { type: 'image/png' });

    await updateProduct('product-id', {
      name: 'Café',
      isActiveInCatalog: true,
      image,
    });

    const body = fetchSpy.mock.calls[0]?.[1]?.body as FormData;
    expect(body.get('image')).toBe(image);
    expect(body.get('isActiveInCatalog')).toBe('true');
  });
});
