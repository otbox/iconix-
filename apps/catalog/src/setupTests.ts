import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import './test/dialogPolyfill.js';
import { clearFavoritesCache } from './features/favorites/useFavoriteProduct.js';
import { clearCatalogProductsCache } from './features/products/hooks/useCatalogProducts.js';

// O jsdom não implementa rolagem; o ScrollRestoration do React Router chama
// window.scrollTo a cada navegação.
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  clearCatalogProductsCache();
  // O carrinho e os favoritos ficam salvos no localStorage; sem limpar, um
  // teste herdaria os do anterior. Os favoritos também ficam em memória.
  localStorage.clear();
  clearFavoritesCache();
  // Alguns testes simulam o compartilhamento nativo, que o jsdom não tem.
  Object.defineProperty(navigator, 'share', {
    value: undefined,
    configurable: true,
  });
  vi.restoreAllMocks();
});
