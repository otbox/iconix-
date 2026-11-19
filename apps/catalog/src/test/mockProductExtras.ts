// O backend ainda não manda a quantidade em estoque, então
// getProductExtras (placeholders/) a devolve vazia. Para testar as telas que
// dependem desse dado (esgotado), o teste simula o que o backend vai mandar.
// A promoção já vem no próprio produto. No arquivo de teste, chame antes:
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
