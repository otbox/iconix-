// Leitura simulada do leitor USB (só para os testes). O relógio é do teste:
// cada tecla chega 5 ms depois da anterior, bem abaixo do limite do
// useBarcodeScanner, por mais lento que esteja o runner da CI.
import { act, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';

const MS_BETWEEN_KEYS = 5;

// Como o navegador faz num campo de texto: o dígito substitui o trecho
// selecionado (ou entra no cursor) e o cursor anda.
function typeInto(field: HTMLInputElement, key: string) {
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  const value = field.value.slice(0, start) + key + field.value.slice(end);
  fireEvent.change(field, { target: { value } });
  field.setSelectionRange(start + 1, start + 1);
}

/**
 * Manda os dígitos e o Enter para `target` (por padrão, o elemento em
 * foco). Num campo de texto, cada dígito também entra nele.
 */
export function simulateBarcodeScan(
  code: string,
  target: Element = document.activeElement ?? document.body,
) {
  const now = vi.spyOn(Date, 'now');
  let time = 1_000_000;
  try {
    act(() => {
      for (const key of `${code}\n`) {
        now.mockReturnValue(time);
        time += MS_BETWEEN_KEYS;
        if (key === '\n') {
          fireEvent.keyDown(target, { key: 'Enter' });
          continue;
        }
        fireEvent.keyDown(target, { key });
        if (target instanceof HTMLInputElement && target.type !== 'file') {
          typeInto(target, key);
        }
      }
    });
  } finally {
    now.mockRestore();
  }
}
