import { useEffect, useRef } from 'react';

type UseBarcodeScannerOptions = {
  /**
   * Leitura reconhecida (dígitos rápidos seguidos de Enter). Devolve true
   * quando a leitura foi tratada: o Enter dela não faz a ação padrão (não
   * aperta o botão em foco nem envia o formulário).
   */
  onScan: (code: string, event: KeyboardEvent) => boolean;
  /**
   * Dígito depois de uma pausa: pode ser o começo de uma leitura. Chamado
   * antes de o dígito entrar no campo, para quem precisa desfazer a leitura.
   */
  onScanStart?: () => void;
  enabled?: boolean;
};

// EAN-8 é o código de barras mais curto do comércio.
const MIN_LENGTH = 8;
// O leitor USB "digita" um dígito a cada poucos milissegundos; uma pessoa
// leva bem mais que isso entre uma tecla e outra.
const MAX_KEY_INTERVAL_MS = 50;

/**
 * Reconhece o leitor de código de barras pelo intervalo entre os dígitos,
 * como o useBarcodeScanner do ERP, mas também dentro de campos: no caixa, o
 * leitor digita onde estiver o foco (o valor recebido do pagamento, o botão
 * "Reenviar pendentes"), e quem usa o hook decide o que fazer com a leitura.
 * Ouve na captura da janela, antes de o campo receber a tecla.
 */
export function useBarcodeScanner({
  onScan,
  onScanStart,
  enabled = true,
}: UseBarcodeScannerOptions): void {
  const callbacks = useRef({ onScan, onScanStart });
  useEffect(() => {
    callbacks.current = { onScan, onScanStart };
  });

  useEffect(() => {
    if (!enabled) return;

    let buffer = '';
    let lastKeyAt = 0;

    function handleKeyDown(event: KeyboardEvent) {
      const now = Date.now();
      const fast = now - lastKeyAt <= MAX_KEY_INTERVAL_MS;
      const modifier = event.ctrlKey || event.altKey || event.metaKey;

      if (/^\d$/.test(event.key) && !modifier) {
        // Um dígito depois de uma pausa começa uma leitura nova.
        if (buffer && fast) {
          buffer += event.key;
        } else {
          buffer = event.key;
          callbacks.current.onScanStart?.();
        }
        lastKeyAt = now;
        return;
      }

      if (event.key === 'Enter' && buffer.length >= MIN_LENGTH && fast) {
        if (callbacks.current.onScan(buffer, event)) event.preventDefault();
      }
      // Qualquer outra tecla (ou o Enter de uma pessoa) desfaz a leitura.
      buffer = '';
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [enabled]);
}
