// Mesma lógica usada no frontend do ERP
// (apps/erp/src/domain/category/categoryName.ts), portada pro backend pra
// validar categoria sem depender de uma lista fixa em código.

// Tira os espaços das pontas e junta os repetidos: "  Moda   praia " vira
// "Moda praia", que é o nome guardado.
export function cleanCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

// O NFD separa o acento da letra, e o replace tira as marcas de acento
// (U+0300 a U+036F); duas grafias são a mesma categoria quando só mudam
// acentos, maiúsculas ou espaços: "Tenis" e "Tênis" não podem virar duas.
function comparableCategoryName(name: string): string {
  return cleanCategoryName(name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** A categoria da lista que é o mesmo nome com outra grafia, se houver. */
export function findSimilarCategory<T extends { name: string }>(
  name: string,
  categories: readonly T[],
): T | undefined {
  const comparable = comparableCategoryName(name);
  return categories.find(
    (category) => comparableCategoryName(category.name) === comparable,
  );
}
