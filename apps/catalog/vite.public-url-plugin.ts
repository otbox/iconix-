import type { Plugin } from 'vite';

// Marcador usado no index.html nas tags da prévia do link (og:url, og:image).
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
    transformIndexHtml(html) {
      // Sem a variável (ex.: em desenvolvimento), as URLs ficam relativas: a
      // página funciona, só a prévia do link não aparece.
      return injectPublicUrl(html, publicUrl ?? '');
    },
  };
}
