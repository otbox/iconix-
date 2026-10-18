// Gera o QR Code da loja virtual para o cartão impresso (US-09): SVG para a
// gráfica e PNG para uso digital. Roda fora do build, só quando o endereço
// muda: `pnpm --filter catalog qr:store [url]`.
//
// Sem URL no comando, o destino é a raiz do catálogo em VITE_PUBLIC_URL (lida
// do .env de produção, o mesmo do build). Com URL, o QR aponta para ela (ex.:
// um linktree, se o PO escolher outro destino).
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { loadEnv } from 'vite';
import { isLocalMachineUrl } from '../src/services/backendBaseUrl.ts';

// Lado mínimo do PNG pedido para impressão nítida no cartão.
export const PNG_WIDTH = 1200;

// Preto sobre branco, margem de 4 módulos (a "zona quieta" que a câmera
// precisa) e correção Q, que aguenta o cartão um pouco gasto ou sujo.
const QR_OPTIONS = {
  errorCorrectionLevel: 'Q',
  margin: 4,
  color: { dark: '#000000', light: '#ffffff' },
} as const;

// Pasta de saída, fora do git (ver .gitignore): o arquivo é gerado de novo
// sempre que o endereço mudar.
const OUTPUT_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'store-qr',
);

// Confere o destino antes de gerar qualquer arquivo. Lança erro com mensagem
// para quem roda o comando; devolve a URL sem espaços nas pontas.
export function validateStoreQrUrl(url: string | undefined): string {
  const value = url?.trim() ?? '';
  if (!value) {
    throw new Error(
      'Informe o endereço do QR: defina VITE_PUBLIC_URL no .env do catálogo ou passe a URL no comando.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(
      `"${value}" não é uma URL completa (ex.: https://catalogo.lojaes.com.br).`,
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(`O QR precisa apontar para um endereço HTTPS: "${value}".`);
  }
  // No celular do cliente, "localhost" seria o próprio aparelho.
  if (isLocalMachineUrl(value)) {
    throw new Error(
      `"${value}" é um endereço desta máquina e não abre no celular do cliente.`,
    );
  }

  return value;
}

export async function generateStoreQr(
  url: string,
): Promise<{ svg: string; png: Buffer }> {
  const target = validateStoreQrUrl(url);
  const [svg, png] = await Promise.all([
    QRCode.toString(target, { ...QR_OPTIONS, type: 'svg' }),
    QRCode.toBuffer(target, { ...QR_OPTIONS, type: 'png', width: PNG_WIDTH }),
  ]);
  return { svg, png };
}

async function main() {
  const env = loadEnv('production', join(OUTPUT_DIR, '..'), 'VITE_');
  const url = process.argv[2] ?? env.VITE_PUBLIC_URL;

  let files: { svg: string; png: Buffer };
  try {
    files = await generateStoreQr(url);
  } catch (error) {
    console.error(`Não gerei o QR Code: ${(error as Error).message}`);
    process.exitCode = 1;
    return;
  }

  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(join(OUTPUT_DIR, 'qr-loja.svg'), files.svg);
  await writeFile(join(OUTPUT_DIR, 'qr-loja.png'), files.png);
  console.log(
    `QR Code de ${url.trim()} gerado em ${OUTPUT_DIR} (qr-loja.svg e qr-loja.png).`,
  );
}

if (import.meta.main) await main();
