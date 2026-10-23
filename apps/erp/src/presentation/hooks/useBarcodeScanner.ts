import { useEffect, useRef, type RefObject } from 'react';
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
  // Com um elemento (o formulário de um diálogo), só as leituras feitas
  // dentro dele contam, inclusive com o foco num campo de texto: o campo
  // volta a ter o que tinha antes da leitura, e o código vai para onScan.
  scope?: RefObject<HTMLElement | null>;
  // O campo do próprio código, dentro do scope: nele os dígitos já são o
  // código, então nada é desfeito e onScan recebe o valor inteiro do campo.
  // Assim, uma digitação que fica mais lenta no meio (ou uma leitura que
  // começa depois de dígitos digitados) não troca o código por um pedaço.
  codeField?: RefObject<HTMLInputElement | null>;
}

const DEFAULT_MIN_LENGTH = 8;
const DEFAULT_MAX_KEY_INTERVAL_MS = 50;

type TextField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

// O campo como estava no primeiro dígito da leitura, para desfazer os
// dígitos que o leitor "digitou" nele.
interface FieldSnapshot {
  field: TextField;
  value: string;
  selectionStart: number | null;
  selectionEnd: number | null;
}

function isTextField(target: EventTarget | null): target is TextField {
  return (
    isTypingTarget(target) &&
    (target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement)
  );
}

function takeSnapshot(target: EventTarget | null): FieldSnapshot | null {
  // O campo de arquivo não recebe os dígitos (nem aceita outro valor).
  if (!isTextField(target) || target.type === 'file') return null;
  const hasSelection = !(target instanceof HTMLSelectElement);
  return {
    field: target,
    value: target.value,
    selectionStart: hasSelection ? safeSelection(target, 'start') : null,
    selectionEnd: hasSelection ? safeSelection(target, 'end') : null,
  };
}

// Alguns tipos de campo (email, number) não têm seleção e lançam erro.
function safeSelection(
  field: HTMLInputElement | HTMLTextAreaElement,
  edge: 'start' | 'end',
): number | null {
  try {
    return edge === 'start' ? field.selectionStart : field.selectionEnd;
  } catch {
    return null;
  }
}

// Devolve o valor pelo setter nativo e avisa com o evento do campo: é assim
// que o React percebe a mudança num campo controlado e atualiza o estado.
function restoreSnapshot({
  field,
  value,
  selectionStart,
  selectionEnd,
}: FieldSnapshot) {
  if (field.value === value) return;
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(field),
    'value',
  )?.set;
  setter?.call(field, value);
  field.dispatchEvent(
    new Event(field instanceof HTMLSelectElement ? 'change' : 'input', {
      bubbles: true,
    }),
  );
  if (!(field instanceof HTMLSelectElement) && selectionStart !== null) {
    try {
      field.setSelectionRange(selectionStart, selectionEnd ?? selectionStart);
    } catch {
      // Campo sem seleção: o valor já voltou, que é o que importa.
    }
  }
}

// Reconhece a leitura do leitor de código de barras em qualquer ponto da
// página: o leitor se apresenta como teclado e manda os dígitos bem rápido,
// seguidos de Enter. Sem scope, dentro de um campo de texto a leitura fica
// com o campo (os dígitos já entram nele) e, com um diálogo aberto, com o
// diálogo.
export function useBarcodeScanner({
  onScan,
  enabled = true,
  minLength = DEFAULT_MIN_LENGTH,
  maxKeyIntervalMs = DEFAULT_MAX_KEY_INTERVAL_MS,
  scope,
  codeField,
}: UseBarcodeScannerOptions): void {
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  });

  useEffect(() => {
    if (!enabled) return;

    let buffer = '';
    let lastKeyAt = 0;
    let snapshot: FieldSnapshot | null = null;

    // Fora do scope (outro diálogo por cima, a página atrás) a tecla não é
    // deste leitor; sem scope, valem as regras da página.
    const ignores = (target: EventTarget | null) => {
      if (scope) {
        const root = scope.current;
        return !root || !(target instanceof Node) || !root.contains(target);
      }
      return isTypingTarget(target) || isModalLayerOpen();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (ignores(event.target)) {
        buffer = '';
        snapshot = null;
        return;
      }

      const now = Date.now();
      const fast = now - lastKeyAt <= maxKeyIntervalMs;

      if (/^\d$/.test(event.key) && !hasModifierKey(event)) {
        // Um dígito depois de uma pausa começa uma leitura nova.
        if (buffer && fast) {
          buffer += event.key;
        } else {
          buffer = event.key;
          snapshot = scope ? takeSnapshot(event.target) : null;
        }
        lastKeyAt = now;
        return;
      }

      if (event.key === 'Enter' && buffer.length >= minLength && fast) {
        // O Enter do leitor não pode apertar o botão que estiver em foco.
        event.preventDefault();
        const field = codeField?.current;
        if (field && event.target === field) {
          onScanRef.current(field.value.replace(/\s/g, ''));
        } else {
          if (snapshot) restoreSnapshot(snapshot);
          onScanRef.current(buffer);
        }
      }
      // Qualquer outra tecla (ou o Enter de uma pessoa) desfaz a leitura.
      buffer = '';
      snapshot = null;
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, minLength, maxKeyIntervalMs, scope, codeField]);
}
