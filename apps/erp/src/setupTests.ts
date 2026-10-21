import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

// Os findBy/waitFor esperam 1s por padrão. No `pnpm test` (e na CI) o turbo
// roda os testes de todos os apps juntos, e abrir uma tela inteira (sessão,
// produtos, estoque) às vezes passava disso. 3s ainda fica abaixo dos 5s do
// teste, para a falha continuar mostrando o que faltou na tela.
configure({ asyncUtilTimeout: 3000 });

// O jsdom não implementa scrollIntoView, usado para mostrar erros na tela.
Element.prototype.scrollIntoView = () => {};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
