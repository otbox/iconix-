import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProduct, updateProduct } from './productApi.js';

// O destaque na vitrine vai no multipart como "true"/"false", como o
// isActiveInCatalog.
function mockFetch() {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json({ id: 'product-id' }));
}

function sentBody(fetchSpy: ReturnType<typeof mockFetch>): FormData {
  return fetchSpy.mock.calls[0][1]?.body as FormData;
}

const image = new File(['foto'], 'cafe.jpg', { type: 'image/jpeg' });
const createPayload = {
  name: 'Café',
  category: 'Alimentos',
  basePrice: 2190,
  image,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('destaque na vitrine no productApi', () => {
  it('cadastro em destaque envia isFeatured "true"', async () => {
    const fetchSpy = mockFetch();
    await createProduct({ ...createPayload, isFeatured: true });
    expect(sentBody(fetchSpy).get('isFeatured')).toBe('true');
  });

  it('cadastro fora do destaque não envia o campo', async () => {
    const fetchSpy = mockFetch();
    await createProduct(createPayload);
    expect(sentBody(fetchSpy).has('isFeatured')).toBe(false);
  });

  it.each([
    [true, 'true'],
    [false, 'false'],
  ])('edição com isFeatured %s envia "%s"', async (isFeatured, text) => {
    const fetchSpy = mockFetch();
    await updateProduct('product-id', { isFeatured });
    expect(sentBody(fetchSpy).get('isFeatured')).toBe(text);
  });

  it('edição sem o destaque não envia o campo', async () => {
    const fetchSpy = mockFetch();
    await updateProduct('product-id', { name: 'Café Especial' });
    expect(sentBody(fetchSpy).has('isFeatured')).toBe(false);
  });
});
