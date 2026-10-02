import type { Plugin } from 'vite';

// Marcador usado no index.html na imagem da prévia do link (og:image).
// Os robôs que montam a prévia no WhatsApp/Instagram/Facebook exigem URL
// absoluta e não executam JavaScript, então o endereço público entra no HTML
// na hora do build.
export const PUBLIC_URL_PLACEHOLDER = '__CATALOG_PUBLIC_URL__';

export function injectPublicUrl(html: string, publicUrl: string): string {
  return html.replaceAll(PUBLIC_URL_PLACEHOLDER, publicUrl.replace(/\/$/, ''));
}

export function catalogPublicUrlPlugin(publicUrl: string | undefined): Plugin {
  return {
    name: 'catalog-public-url',
    transformIndexHtml: {
      // Roda antes do Vite tratar os endereços do HTML. Depois dele, o Vite
      // já teria colocado a base na frente do marcador (em rotas como
      // /produtos/:id, o resultado viraria "//og-image-v1.png").
      order: 'pre',
      handler(html) {
        // Sem a variável (ex.: em desenvolvimento), a URL fica relativa: a
        // página funciona, só a prévia do link sai sem imagem.
        return injectPublicUrl(html, publicUrl ?? '');
      },
    },
  };
}
