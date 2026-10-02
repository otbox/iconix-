export type ShareLinkData = {
  title: string;
  url: string;
};

export type ShareLinkResult =
  | { outcome: 'shared' }
  | { outcome: 'cancelled' }
  | { outcome: 'copied' }
  | { outcome: 'manual'; url: string };

function isCancelledByUser(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

// Três níveis, do melhor para o mais simples:
// 1. folha de compartilhamento do próprio celular (Web Share API);
// 2. copiar o link para a área de transferência;
// 3. devolver o link para o cliente copiar à mão.
// Os dois primeiros só existem em HTTPS (ou localhost) e nem todo navegador
// tem; os navegadores internos do Instagram/Facebook, por exemplo, não têm o 1.
export async function shareLink(data: ShareLinkData): Promise<ShareLinkResult> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      return { outcome: 'shared' };
    } catch (error) {
      if (isCancelledByUser(error)) return { outcome: 'cancelled' };
      console.error('Falha ao abrir o compartilhamento do sistema', { error });
    }
  }

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(data.url);
      return { outcome: 'copied' };
    } catch (error) {
      console.error('Falha ao copiar o link', { error });
    }
  }

  return { outcome: 'manual', url: data.url };
}
