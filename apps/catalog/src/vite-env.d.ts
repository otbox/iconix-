/// <reference types="vite/client" />

// Variáveis de ambiente que o catálogo lê (documentadas no .env.example).
interface ImportMetaEnv {
  /** URL do backend: alvo do proxy em dev e endereço usado no build. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
