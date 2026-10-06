import { describe, expect, it, vi } from 'vitest';
import { listProducts } from './productCatalogApi.js';
import { EXAMPLE_PRODUCTS } from './provisional/exampleProducts.js';

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('listProducts', () => {
  it('usa os produtos do backend, com o SKU e o EAN do Figma pelo nome', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([
        {
          id: '0b6c1d2e-0000-4000-8000-000000000001',
          name: 'pilha aa alcalina  4un',
          category: 'Eletrônicos',
          sellingPrice: 1690,
          imageUrl: 'https://cdn/pilha.png',
          stockQuantity: 3,
        },
        {
          id: '0b6c1d2e-0000-4000-8000-000000000002',
          name: 'Garrafa Térmica',
          category: 'Casa',
          sellingPrice: 5990,
          imageUrl: 'https://cdn/garrafa.png',
          stockQuantity: 0,
        },
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    const [pilha, garrafa] = await listProducts();

    expect(fetchMock.mock.calls[0]).toEqual([
      '/backend/api/v1/products',
      expect.anything(),
    ]);
    // O id e o preço são os reais; SKU, EAN e detalhe vêm do exemplo.
    expect(pilha).toEqual({
      id: '0b6c1d2e-0000-4000-8000-000000000001',
      name: 'pilha aa alcalina  4un',
      sku: 'EL-012',
      barcode: '7891033481023',
      detail: 'Duracell / Loja ES',
      priceInCents: 1690,
    });
    expect(garrafa).toMatchObject({
      sku: expect.stringMatching(/^CA-\d{3}$/),
      barcode: null,
      detail: 'Casa',
      priceInCents: 5990,
    });
  });

  it('sem o backend, continua com os 6 produtos do Figma', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    await expect(listProducts()).resolves.toBe(EXAMPLE_PRODUCTS);
  });
});
