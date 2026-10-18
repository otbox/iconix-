import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import {
  DEV_PROXY_PATH,
  resolveBackendBaseUrl,
} from './src/services/backendBaseUrl.js';
import { catalogPublicUrlPlugin } from './vite.public-url-plugin.js';

const DEV_SERVER_PORT = 5175;
const DEFAULT_BACKEND_URL = 'http://localhost:3000';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const backendUrl = env.VITE_API_URL?.trim() || DEFAULT_BACKEND_URL;

  // O build chama o backend direto pela VITE_API_URL, menos quando ela falta
  // ou aponta para esta máquina: aí as chamadas vão para /backend (ver
  // src/services/backendBaseUrl.ts).
  if (
    mode === 'production' &&
    resolveBackendBaseUrl({
      isDev: false,
      configuredUrl: env.VITE_API_URL,
    }) === DEV_PROXY_PATH
  ) {
    console.warn(
      env.VITE_API_URL?.trim()
        ? `VITE_API_URL aponta para esta máquina (${env.VITE_API_URL}): o build chama /backend, que só o preview local repassa para o backend. Para publicar, use a URL pública do backend.`
        : 'VITE_API_URL não definida: o catálogo publicado vai chamar /backend, que só funciona se a hospedagem repassar esse caminho para o backend.',
    );
  }

  if (mode === 'production' && !env.VITE_PUBLIC_URL) {
    console.warn(
      'VITE_PUBLIC_URL não definida: a prévia do link compartilhado (og:image) vai ficar com URL relativa e não aparece no WhatsApp.',
    );
  }

  // O front e o backend rodam em portas diferentes, então uma chamada direta
  // do navegador seria bloqueada por CORS. O proxy faz o Vite repassar
  // `/backend/*` para o backend, removendo o prefixo:
  // `/backend/api/v1/products` -> `${backendUrl}/api/v1/products`.
  const backendProxy: Record<string, ProxyOptions> = {
    [DEV_PROXY_PATH]: {
      target: backendUrl,
      changeOrigin: true,
      rewrite: (path) => path.slice(DEV_PROXY_PATH.length) || '/',
    },
  };

  return {
    plugins: [react(), catalogPublicUrlPlugin(env.VITE_PUBLIC_URL)],
    server: {
      port: DEV_SERVER_PORT,
      proxy: backendProxy,
    },
    // O preview do build (`pnpm --filter catalog preview`, porta 4173) usa o
    // mesmo proxy: um build feito com o backend desta máquina continua
    // chamando /backend, e o CORS do backend não libera a porta do preview.
    preview: {
      proxy: backendProxy,
    },
  };
});
