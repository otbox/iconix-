// PROVISÓRIO: ordem dos chips de categoria da vitrine, igual à do Figma (o
// "Todos" vem sempre antes, no CategoryFilter). Fica aqui até a API de
// categorias informar a ordem de exibição (#92); aí sortCategories passa a
// usar essa ordem e este arquivo é apagado.
//
// "Roupas", "Bijuterias" e "Relógios" ainda não existem no PRODUCT_CATEGORIES
// do backend: até lá os chips mostram só as categorias que vierem nos
// produtos, e as que não estão nesta lista vêm depois, em ordem alfabética.
export const CATEGORY_ORDER: readonly string[] = [
  'Roupas',
  'Eletrônicos',
  'Bijuterias',
  'Relógios',
];

function getCategoryPosition(category: string): number {
  const position = CATEGORY_ORDER.indexOf(category);
  return position === -1 ? CATEGORY_ORDER.length : position;
}

export function sortCategories(categories: Iterable<string>): string[] {
  return [...categories].sort(
    (first, second) =>
      getCategoryPosition(first) - getCategoryPosition(second) ||
      first.localeCompare(second, 'pt-BR'),
  );
}
