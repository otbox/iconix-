/// <reference types="vite/client" />

// Variáveis de ambiente que o catálogo lê (documentadas no .env.example).
interface ImportMetaEnv {
  /** URL do backend: alvo do proxy em dev e endereço usado no build. */
  readonly VITE_API_URL?: string;
  /** WhatsApp da loja que recebe pedidos e dúvidas (formato internacional). */
  readonly VITE_STORE_WHATSAPP_NUMBER?: string;
  /** Endereço de retirada mostrado na página do produto. */
  readonly VITE_STORE_PICKUP_ADDRESS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
