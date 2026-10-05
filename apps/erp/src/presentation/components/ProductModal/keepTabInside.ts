import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

// Escondido por CSS (display: none no próprio elemento ou num pai) não
// recebe foco. O checkVisibility enxerga os dois casos; sem ele, confere ao
// menos o próprio elemento.
function isShown(element: HTMLElement): boolean {
  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility();
  }
  return getComputedStyle(element).display !== 'none';
}

// O que o Tab alcança dentro do contêiner, na ordem da tela: ficam de fora
// os desabilitados (como os botões durante o envio) e os escondidos.
function tabbableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (element) =>
      !element.matches(':disabled') &&
      element.tabIndex >= 0 &&
      isShown(element),
  );
}

/**
 * Faz o Tab e o Shift+Tab darem a volta dentro de um diálogo modal, sem
 * chegar à página atrás dele. Com o foco no próprio diálogo (logo depois de
 * abrir), o Tab vai para o primeiro elemento e o Shift+Tab, para o último.
 */
export function keepTabInside(
  event: ReactKeyboardEvent,
  container: HTMLElement,
): void {
  if (event.key !== 'Tab') return;
  const elements = tabbableElements(container);
  if (elements.length === 0) {
    event.preventDefault();
    return;
  }
  const first = elements[0];
  const last = elements[elements.length - 1];
  const active = document.activeElement;
  const onContainer = !elements.some((element) => element === active);

  if (event.shiftKey && (active === first || onContainer)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || onContainer)) {
    event.preventDefault();
    first.focus();
  }
}
