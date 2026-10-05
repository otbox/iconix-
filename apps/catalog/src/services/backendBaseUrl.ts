// Escolhe de onde saem as chamadas ao backend. Fica separado de backendApi.ts
// porque o vite.config.ts também usa estas regras, e lá não existe
// import.meta.env.

// Prefixo que o Vite repassa para o backend real, no dev server e no preview
// do build (ver o proxy em vite.config.ts).
export const DEV_PROXY_PATH = '/backend';

type BackendBaseUrlOptions = {
  isDev: boolean;
  configuredUrl: string | undefined;
};

// Endereço desta máquina (localhost, *.localhost, 127.x.x.x ou [::1]). Um
// endereço que não é URL completa (ex.: /api) não conta.
export function isLocalMachineUrl(url: string): boolean {
  let hostname: string;
  try {
    ({ hostname } = new URL(url));
  } catch {
    return false;
  }

  return (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === '[::1]' ||
    /^127(\.\d{1,3}){3}$/.test(hostname)
  );
}

// Mesmo padrão do ERP: no desenvolvimento as chamadas passam pelo proxy do
// Vite; no build de produção (o catálogo publicado, aberto pelo link do
// WhatsApp) não existe servidor Vite, então o front chama o backend direto
// pela URL de VITE_API_URL (o backend precisa liberar o endereço do catálogo
// em CORS_ORIGINS).
//
// O build continua usando /backend em dois casos:
// - sem a variável: só funciona se a hospedagem repassar esse caminho para o
//   backend;
// - com um endereço desta máquina (o valor do .env.example): esse build só
//   roda aqui, no preview (`pnpm --filter catalog preview`), que repassa
//   /backend para a mesma VITE_API_URL. Chamar direto daria erro de CORS (o
//   backend só libera as portas do dev server) e, no celular, "localhost"
//   seria o próprio aparelho.
export function resolveBackendBaseUrl({
  isDev,
  configuredUrl,
}: BackendBaseUrlOptions): string {
  const url = configuredUrl?.trim();
  if (isDev || !url || isLocalMachineUrl(url)) return DEV_PROXY_PATH;
  return url.replace(/\/+$/, '');
}
