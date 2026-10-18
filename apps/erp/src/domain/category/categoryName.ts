import { toComparableText } from '../text/comparableText.js';

// Tira os espaços das pontas e junta os repetidos: "  Moda   praia " vira
// "Moda praia", que é o nome guardado.
export function cleanCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

// Duas grafias são a mesma categoria quando só mudam acentos, maiúsculas ou
// espaços: "Tenis" e "Tênis" não podem virar duas categorias.
function comparableCategoryName(name: string): string {
  return toComparableText(cleanCategoryName(name));
}

/** A categoria da lista que é o mesmo nome com outra grafia, se houver. */
export function findSimilarCategory(
  name: string,
  categories: readonly string[],
): string | undefined {
  const comparable = comparableCategoryName(name);
  return categories.find(
    (category) => comparableCategoryName(category) === comparable,
  );
}
