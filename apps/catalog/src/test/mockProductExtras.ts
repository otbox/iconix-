// O backend ainda não manda promoção, estoque, coleção, destaques nem
// galeria, então getProductExtras (placeholders/) devolve tudo vazio. Para
// testar as telas que dependem desses dados (promoção, esgotado), o teste
// simula o que o backend vai mandar. No arquivo de teste, chame antes:
//   vi.mock('<caminho>/placeholders/productExtras.js', { spy: true });
import { afterEach, vi } from 'vitest';
import {
  getProductExtras,
  type ProductExtras,
} from '../features/products/placeholders/productExtras.js';

const actualModule = await vi.importActual<
  typeof import('../features/products/placeholders/productExtras.js')
>('../features/products/placeholders/productExtras.js');

/** Dados extras por id do produto; os outros produtos ficam com o padrão. */
export function mockProductExtras(
  extrasByProductId: Record<string, Partial<ProductExtras>>,
) {
  vi.mocked(getProductExtras).mockImplementation((product) => ({
    ...actualModule.getProductExtras(product),
    ...extrasByProductId[product.id],
  }));
}

// Cada teste começa com o padrão, sem os dados simulados do anterior.
afterEach(() => {
  vi.mocked(getProductExtras).mockReset();
});
