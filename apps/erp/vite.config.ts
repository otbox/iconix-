import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const DEV_SERVER_PORT = 5174;
const DEFAULT_BACKEND_URL = 'http://127.0.0.1:3000';

// Prefixo que o front usa para falar com o backend. Precisa bater com
// BACKEND_BASE_PATH em src/infrastructure/api/backendApi.ts.
const BACKEND_PROXY_PATH = '/backend';

// O backend grava o cookie de refresh com Path=/api/v1/auth, mas o navegador
// chama /backend/api/v1/auth: sem reescrever o Path, o cookie não voltaria.
const AUTH_COOKIE_PATH = '/api/v1/auth';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const backendUrl = env.VITE_API_URL?.trim() || DEFAULT_BACKEND_URL;

  return {
    plugins: [react()],
    server: {
      port: DEV_SERVER_PORT,
      strictPort: true,
      // O front e o backend rodam em portas diferentes, então uma chamada
      // direta do navegador seria bloqueada por CORS. O proxy faz o dev
      // server repassar `/backend/*` para o backend, removendo o prefixo:
      // `/backend/api/v1/products` -> `${backendUrl}/api/v1/products`.
      proxy: {
        [BACKEND_PROXY_PATH]: {
          target: backendUrl,
          changeOrigin: true,
          rewrite: (path) => path.slice(BACKEND_PROXY_PATH.length) || '/',
          cookiePathRewrite: {
            [AUTH_COOKIE_PATH]: `${BACKEND_PROXY_PATH}${AUTH_COOKIE_PATH}`,
          },
        },
      },
    },
  };
});
