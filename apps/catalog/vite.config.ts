import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const DEV_SERVER_PORT = 5175;
const DEFAULT_BACKEND_URL = 'http://localhost:3000';

// Prefixo que o front usa para falar com o backend em desenvolvimento.
// Precisa bater com DEV_PROXY_PATH em src/services/backendApi.ts.
const BACKEND_PROXY_PATH = '/backend';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const backendUrl = env.VITE_API_URL || DEFAULT_BACKEND_URL;

  return {
    plugins: [react()],
    server: {
      port: DEV_SERVER_PORT,
      // O front e o backend rodam em portas diferentes, então uma chamada
      // direta do navegador seria bloqueada por CORS. O proxy faz o dev
      // server repassar `/backend/*` para o backend, removendo o prefixo:
      // `/backend/api/v1/products` -> `${backendUrl}/api/v1/products`.
      proxy: {
        [BACKEND_PROXY_PATH]: {
          target: backendUrl,
          changeOrigin: true,
          rewrite: (path) => path.slice(BACKEND_PROXY_PATH.length) || '/',
        },
      },
    },
  };
});
