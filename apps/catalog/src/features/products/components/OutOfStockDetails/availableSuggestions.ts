import { getProductExtras } from '../../placeholders/productExtras.js';
import type { CatalogProduct } from '../../types.js';

// O Figma mostra 2 cards lado a lado.
const MAX_SUGGESTIONS = 2;

// "Sugestões disponíveis" do produto esgotado: outros produtos da mesma
// categoria que o cliente consegue comprar agora, na ordem do catálogo.
// Dado provisório: o estoque vem de placeholders/ até o backend mandar o
// stockStatus (hoje o backend nem devolve os produtos esgotados).
export function getAvailableSuggestions(
  product: CatalogProduct,
  catalogProducts: CatalogProduct[],
): CatalogProduct[] {
  return catalogProducts
    .filter(
      (candidate) =>
        candidate.id !== product.id &&
        candidate.category === product.category &&
        getProductExtras(candidate).stockStatus !== 'out_of_stock',
    )
    .slice(0, MAX_SUGGESTIONS);
}
