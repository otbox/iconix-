import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // Contador OFF-NNNN e vendas guardadas no navegador não passam de um teste
  // para o outro.
  window.localStorage.clear();
});
