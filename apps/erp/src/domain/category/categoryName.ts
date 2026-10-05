// Tira os espaços das pontas e junta os repetidos: "  Moda   praia " vira
// "Moda praia", que é o nome guardado.
export function cleanCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

// Duas grafias são a mesma categoria quando só mudam acentos, maiúsculas ou
// espaços: "Tenis" e "Tênis" não podem virar duas categorias. O NFD separa o
// acento da letra, e o replace tira as marcas de acento (U+0300 a U+036F).
function comparableCategoryName(name: string): string {
  return cleanCategoryName(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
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
