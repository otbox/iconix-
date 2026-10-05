import { isTauri } from '@tauri-apps/api/core';

/**
 * Abre um link fora do PDV (ex.: WhatsApp). Na janela do Tauri, o navegador
 * do sistema é aberto pelo plugin opener (permissão `opener:default`); no
 * navegador, abre uma nova aba.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (isTauri()) {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
