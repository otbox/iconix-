import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

// Mesma regra do diálogo de produto do ERP
// (apps/erp/src/presentation/components/ProductModal/keepTabInside.ts).
const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

function tabbableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((element) => !element.matches(':disabled') && element.tabIndex >= 0);
}

/**
 * Faz o Tab e o Shift+Tab darem a volta dentro de um diálogo modal, sem
 * chegar à página atrás dele.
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
