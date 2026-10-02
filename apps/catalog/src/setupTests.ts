import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { clearCatalogProductsCache } from './features/products/hooks/useCatalogProducts.js';

// O jsdom não implementa rolagem; o ScrollRestoration do React Router chama
// window.scrollTo a cada navegação.
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  clearCatalogProductsCache();
  vi.restoreAllMocks();
});
