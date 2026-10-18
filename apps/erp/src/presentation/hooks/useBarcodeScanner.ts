import { useEffect, useRef } from 'react';
import {
  hasModifierKey,
  isModalLayerOpen,
  isTypingTarget,
} from './keyboardContext.js';

interface UseBarcodeScannerOptions {
  onScan: (code: string) => void;
  enabled?: boolean;
  // EAN-8 é o código de barras mais curto do comércio.
  minLength?: number;
  // O leitor USB "digita" um dígito a cada poucos milissegundos; uma pessoa
  // leva bem mais que isso entre uma tecla e outra.
  maxKeyIntervalMs?: number;
}

const DEFAULT_MIN_LENGTH = 8;
const DEFAULT_MAX_KEY_INTERVAL_MS = 50;

// Reconhece a leitura do leitor de código de barras em qualquer ponto da
// página ("Leitor EAN pronto" no Figma): o leitor se apresenta como teclado
// e manda os dígitos bem rápido, seguidos de Enter. Dentro de um campo de
// texto a leitura fica com o campo (os dígitos já entram nele) e, com um
// diálogo aberto, com o diálogo.
export function useBarcodeScanner({
  onScan,
  enabled = true,
  minLength = DEFAULT_MIN_LENGTH,
  maxKeyIntervalMs = DEFAULT_MAX_KEY_INTERVAL_MS,
}: UseBarcodeScannerOptions): void {
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  });

  useEffect(() => {
    if (!enabled) return;

    let buffer = '';
    let lastKeyAt = 0;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || isModalLayerOpen()) {
        buffer = '';
        return;
      }

      const now = Date.now();
      const fast = now - lastKeyAt <= maxKeyIntervalMs;

      if (/^\d$/.test(event.key) && !hasModifierKey(event)) {
        // Um dígito depois de uma pausa começa uma leitura nova.
        buffer = buffer && fast ? buffer + event.key : event.key;
        lastKeyAt = now;
        return;
      }

      if (event.key === 'Enter' && buffer.length >= minLength && fast) {
        // O Enter do leitor não pode apertar o botão que estiver em foco.
        event.preventDefault();
        onScanRef.current(buffer);
      }
      // Qualquer outra tecla (ou o Enter de uma pessoa) desfaz a leitura.
      buffer = '';
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, minLength, maxKeyIntervalMs]);
}
