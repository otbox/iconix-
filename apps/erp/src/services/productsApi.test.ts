import { describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from './backendApi.js';
import { createProduct } from './productsApi.js';

describe('createProduct', () => {
  it('sends multipart data to the product endpoint', async () => {
    const product = {
      id: 'product-id',
      name: 'Café',
      barcode: '7891234567890',
      category: null,
      price: 1990,
      description: null,
      imageUrl: null,
      imageKey: null,
    };
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json(product, { status: 201 }));
    const data = new FormData();
    data.set('name', 'Café');

    await expect(createProduct(data)).resolves.toMatchObject(product);
    expect(fetchSpy).toHaveBeenCalledWith(
      `${BACKEND_BASE_PATH}/api/v1/products`,
      { method: 'POST', body: data },
    );
  });
});
