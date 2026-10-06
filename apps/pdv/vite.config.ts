import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error type error without @types/node package
import process from 'node:process';
const host = process.env.TAURI_DEV_HOST;

const DEFAULT_BACKEND_URL = 'http://127.0.0.1:3000';

// Prefixo que o caixa usa para falar com o backend principal. Precisa bater
// com BACKEND_BASE_PATH em src/infrastructure/api/backendApi.ts.
const BACKEND_PROXY_PATH = '/backend';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const backendUrl = env.VITE_API_URL?.trim() || DEFAULT_BACKEND_URL;

  return {
    plugins: [react()],

    // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
    //
    // 1. prevent Vite from obscuring rust errors
    clearScreen: false,
    // 2. tauri expects a fixed port, fail if that port is not available
    server: {
      port: 1420,
      strictPort: true,
      host: host || false,
      hmr: host
        ? {
            protocol: 'ws',
            host,
            port: 1421,
          }
        : undefined,
      watch: {
        // 3. tell Vite to ignore watching `src-tauri`
        ignored: ['**/src-tauri/**'],
      },
      // O caixa (porta 1420) e o backend rodam em portas diferentes, e o CORS
      // do backend não libera o caixa. Como no ERP, o proxy repassa
      // `/backend/*` para o backend, sem o prefixo:
      // `/backend/api/v1/sales` -> `${backendUrl}/api/v1/sales`.
      proxy: {
        [BACKEND_PROXY_PATH]: {
          target: backendUrl,
          changeOrigin: true,
          rewrite: (path: string) =>
            path.slice(BACKEND_PROXY_PATH.length) || '/',
        },
      },
    },
  };
});
