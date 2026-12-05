import type { Category } from './category.types.js';

/** Categoria com a posição de exibição no catálogo (null = sem posição). */
// Só o que a tela de ordem usa: as subcategorias não entram na ordem.
export interface PositionedCategory extends Pick<Category, 'id' | 'name'> {
  position: number | null;
}

export interface PositionChange {
  id: string;
  position: number | null;
}

function compareNames(first: string, second: string): number {
  return first.localeCompare(second, 'pt-BR');
}

/**
 * A ordem do catálogo, a mesma do backend: primeiro as categorias com
 * posição (menor primeiro), depois as sem posição em ordem alfabética.
 */
export function sortByDisplayOrder(
  categories: PositionedCategory[],
): PositionedCategory[] {
  return [...categories].sort((first, second) => {
    const firstPosition = first.position ?? Number.POSITIVE_INFINITY;
    const secondPosition = second.position ?? Number.POSITIVE_INFINITY;
    if (firstPosition !== secondPosition) {
      return firstPosition < secondPosition ? -1 : 1;
    }
    return compareNames(first.name, second.name);
  });
}

/** A lista com a categoria do índice trocada de lugar com a vizinha. */
export function moveCategory<T>(list: T[], index: number, offset: -1 | 1): T[] {
  const target = index + offset;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length)
    return list;
  const moved = [...list];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved;
}

export function hasSameOrder(
  first: Pick<Category, 'id'>[],
  second: Pick<Category, 'id'>[],
): boolean {
  return (
    first.length === second.length &&
    first.every((category, index) => category.id === second[index].id)
  );
}

/**
 * Posições a enviar para o catálogo ficar na ordem da lista, só das
 * categorias que mudaram. Cada uma vai para o próprio índice (0 = primeira),
 * menos o fim da lista que já sai sozinho do backend: categorias sem posição
 * em ordem alfabética continuam sem posição, para a que for criada depois
 * entrar no meio delas, também em ordem alfabética.
 */
export function getPositionChanges(
  ordered: PositionedCategory[],
): PositionChange[] {
  let tailStart = ordered.length;
  while (tailStart > 0) {
    const candidate = ordered[tailStart - 1];
    const next = ordered[tailStart];
    const keepsAlphabetical =
      !next || compareNames(candidate.name, next.name) <= 0;
    if (candidate.position !== null || !keepsAlphabetical) break;
    tailStart -= 1;
  }

  return ordered
    .slice(0, tailStart)
    .map((category, index) => ({ category, position: index }))
    .filter(({ category, position }) => category.position !== position)
    .map(({ category, position }) => ({ id: category.id, position }));
}
