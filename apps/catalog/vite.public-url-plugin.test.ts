import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  catalogPublicUrlPlugin,
  injectPublicUrl,
  PUBLIC_URL_PLACEHOLDER,
} from './vite.public-url-plugin.js';

describe('injectPublicUrl', () => {
  it('turns the placeholder into the absolute public URL', () => {
    const html = `<meta property="og:image" content="${PUBLIC_URL_PLACEHOLDER}/og-image-v1.png" />`;

    expect(injectPublicUrl(html, 'https://lojaes.com.br/')).toBe(
      '<meta property="og:image" content="https://lojaes.com.br/og-image-v1.png" />',
    );
  });

  it('leaves a relative URL when no public URL is configured', () => {
    const html = `<meta property="og:image" content="${PUBLIC_URL_PLACEHOLDER}/og-image-v1.png" />`;

    expect(injectPublicUrl(html, '')).toBe(
      '<meta property="og:image" content="/og-image-v1.png" />',
    );
  });
});

describe('catalogPublicUrlPlugin', () => {
  // Se rodar depois do Vite, o marcador recebe a base na frente e a URL da
  // imagem quebra fora da home.
  it('runs before Vite handles the URLs of the HTML', () => {
    expect(catalogPublicUrlPlugin('https://lojaes.com.br')).toMatchObject({
      transformIndexHtml: { order: 'pre' },
    });
  });
});

describe('index.html', () => {
  // O Vitest roda na pasta do app (apps/catalog), onde fica o index.html.
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

  // A prévia só funciona com as tags no HTML estático (os robôs não rodam JS).
  it.each([
    'og:title',
    'og:description',
    'og:image',
    'og:type',
    'twitter:card',
  ])('declares the %s tag for the link preview', (tagName) => {
    expect(html).toMatch(new RegExp(`(property|name)="${tagName}"`));
  });

  // Com uma só página para todas as rotas, a og:url levaria todo link
  // compartilhado no Facebook para a home.
  it('does not declare og:url', () => {
    expect(html).not.toContain('property="og:url"');
  });

  it('points the link preview image to a file that exists in public/', () => {
    const imageFileName = html.match(
      new RegExp(`${PUBLIC_URL_PLACEHOLDER}/(og-image-v\\d+\\.png)`),
    )?.[1];

    expect(imageFileName).toBeDefined();
    expect(existsSync(resolve(process.cwd(), 'public', imageFileName!))).toBe(
      true,
    );
  });
});
