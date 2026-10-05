// Os favoritos ficam só no navegador (ainda não há conta de cliente nem tela
// de favoritos). O ":v1" permite mudar o formato salvo no futuro, como no
// carrinho (cartStorage.ts).
export const FAVORITES_STORAGE_KEY = 'loja-es:favoritos:v1';

// O valor salvo pode ter sido editado à mão, então é conferido antes de usar.
function isProductIdList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (productId) => typeof productId === 'string' && productId !== '',
    )
  );
}

export function loadFavoriteProductIds(): string[] {
  try {
    const storedValue = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (storedValue === null) {
      return [];
    }

    const parsedValue: unknown = JSON.parse(storedValue);
    if (!isProductIdList(parsedValue)) {
      console.warn('Favoritos salvos no navegador em formato inválido', {
        storedValue,
      });
      return [];
    }

    return [...new Set(parsedValue)];
  } catch (error) {
    // JSON quebrado ou localStorage bloqueado (ex.: cookies desativados).
    console.warn('Não foi possível ler os favoritos salvos no navegador', {
      error,
    });
    return [];
  }
}

export function saveFavoriteProductIds(productIds: string[]) {
  try {
    window.localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(productIds),
    );
  } catch (error) {
    // Sem localStorage o coração continua funcionando; ele só não sobrevive
    // a recarregar a página.
    console.warn('Não foi possível salvar os favoritos no navegador', {
      error,
    });
  }
}
