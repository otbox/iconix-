import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    // Os testes do fluxo passam vários itens e o pagamento pela tela; com a
    // máquina ocupada (CI com todos os apps em paralelo), 5 s é pouco.
    testTimeout: 15000,
  },
});
