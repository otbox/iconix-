import { useCallback, useSyncExternalStore } from 'react';
import {
  loadFavoriteProductIds,
  saveFavoriteProductIds,
} from './favoritesStorage.js';

// Lista em memória, compartilhada por todos os corações da página sem precisar
// de um provider: cada card assina as mudanças pelo useSyncExternalStore.
// Começa vazia (null) e é lida do localStorage no primeiro uso.
let favoriteProductIds: ReadonlySet<string> | null = null;
const listeners = new Set<() => void>();

// Para os testes simularem uma página recarregada (a lista volta a ser lida
// do localStorage). O setupTests.ts chama depois de cada teste.
export function clearFavoritesCache() {
  favoriteProductIds = null;
}

function getFavoriteProductIds(): ReadonlySet<string> {
  favoriteProductIds ??= new Set(loadFavoriteProductIds());
  return favoriteProductIds;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function toggleFavoriteProduct(productId: string) {
  const nextIds = new Set(getFavoriteProductIds());
  if (nextIds.has(productId)) {
    nextIds.delete(productId);
  } else {
    nextIds.add(productId);
  }

  // Um Set novo (e não o mesmo alterado), para o React notar a mudança.
  favoriteProductIds = nextIds;
  saveFavoriteProductIds([...nextIds]);
  listeners.forEach((listener) => listener());
}

export function useFavoriteProduct(productId: string) {
  // Devolve só o booleano deste produto: marcar outro produto não renderiza
  // este card de novo.
  const isFavorite = useSyncExternalStore(subscribe, () =>
    getFavoriteProductIds().has(productId),
  );
  const toggleFavorite = useCallback(
    () => toggleFavoriteProduct(productId),
    [productId],
  );

  return { isFavorite, toggleFavorite };
}
