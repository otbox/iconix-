import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import './test/dialogPolyfill.js';
import { clearCatalogProductsCache } from './features/products/hooks/useCatalogProducts.js';
import { clearCategoryOrderCache } from './features/products/hooks/useCategoryOrder.js';
import { clearStoreInfoCache } from './features/store/hooks/useStoreInfo.js';

// O jsdom não implementa rolagem; o ScrollRestoration do React Router chama
// window.scrollTo a cada navegação.
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  clearCatalogProductsCache();
  clearCategoryOrderCache();
  clearStoreInfoCache();
  // O carrinho fica salvo no localStorage; sem limpar, um teste herdaria o
  // do anterior.
  localStorage.clear();
  // Alguns testes simulam o compartilhamento nativo, que o jsdom não tem.
  Object.defineProperty(navigator, 'share', {
    value: undefined,
    configurable: true,
  });
  vi.restoreAllMocks();
});
