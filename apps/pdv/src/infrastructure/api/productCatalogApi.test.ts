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
  it('usa os produtos do backend, com o código, o EAN e o estoque reais e o detalhe do Figma pelo nome', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([
        {
          id: '0b6c1d2e-0000-4000-8000-000000000001',
          code: 'Y5ZQC',
          barcode: '7891033481026',
          name: 'pilha aa alcalina  4un',
          category: 'Eletrônicos',
          pixPrice: 1690,
          imageUrl: 'https://cdn/pilha.png',
          stockQuantity: 3,
        },
        {
          id: '0b6c1d2e-0000-4000-8000-000000000002',
          code: 'EPSTP',
          barcode: null,
          name: 'Garrafa Térmica',
          category: 'Casa',
          pixPrice: 5990,
          basePrice: 6590,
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
    // O id, o código, o EAN, o preço e o estoque são os reais; só o detalhe
    // vem do exemplo.
    expect(pilha).toEqual({
      id: '0b6c1d2e-0000-4000-8000-000000000001',
      name: 'pilha aa alcalina  4un',
      code: 'Y5ZQC',
      barcode: '7891033481026',
      detail: 'Duracell / Loja ES',
      priceInCents: 1690,
      cardPriceInCents: 1690,
      stockQuantity: 3,
    });
    expect(garrafa).toMatchObject({
      code: 'EPSTP',
      barcode: null,
      detail: 'Casa',
      priceInCents: 5990,
      cardPriceInCents: 6590,
      stockQuantity: 0,
    });
  });

  it('produto do backend sem o estoque fica "não conferido"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse([
          {
            id: 'p1',
            code: 'QPE54',
            barcode: null,
            name: 'Garrafa',
            category: 'Casa',
            pixPrice: 100,
          },
        ]),
      ),
    );

    const [garrafa] = await listProducts();

    expect(garrafa.stockQuantity).toBeNull();
  });

  it('sem o backend, continua com os 6 produtos do Figma, com o estoque "não conferido"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    await expect(listProducts()).resolves.toBe(EXAMPLE_PRODUCTS);
    expect(
      EXAMPLE_PRODUCTS.every((product) => product.stockQuantity === null),
    ).toBe(true);
  });
});
