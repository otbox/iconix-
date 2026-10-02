import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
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

  it('leaves relative URLs when no public URL is configured', () => {
    const html = `<meta property="og:url" content="${PUBLIC_URL_PLACEHOLDER}/" />`;

    expect(injectPublicUrl(html, '')).toBe(
      '<meta property="og:url" content="/" />',
    );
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
    'og:url',
    'og:type',
    'twitter:card',
  ])('declares the %s tag for the link preview', (tagName) => {
    expect(html).toMatch(new RegExp(`(property|name)="${tagName}"`));
  });

  it('points the link preview image to the public URL placeholder', () => {
    expect(html).toContain(`${PUBLIC_URL_PLACEHOLDER}/og-image-v1.png`);
  });
});
