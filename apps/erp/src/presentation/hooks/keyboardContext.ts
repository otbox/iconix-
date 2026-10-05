// Regras comuns aos atalhos de teclado e ao leitor de código de barras: os
// dois escutam a página inteira, então precisam saber quando a tecla é de
// outra pessoa (um campo de texto, um diálogo, um botão).

// Campos em que a tecla vira texto. Caixas de marcar e botões de rádio ficam
// de fora: neles o Espaço é tratado à parte (isSpaceOwner).
const TEXT_ENTRY_SELECTOR = [
  'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"])',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ');

// Elementos em que o Espaço já tem uma ação do navegador (apertar o botão,
// marcar a caixa, abrir o link).
const SPACE_OWNER_SELECTOR = [
  'button',
  'a[href]',
  'summary',
  'input',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="radio"]',
  '[role="tab"]',
  '[role="option"]',
  '[role="menuitem"]',
  '[role="menuitemradio"]',
].join(', ');

// Diálogos abertos (formulário, confirmações) e a gaveta do menu no celular
// (data-modal-layer): enquanto um deles está na tela, a página atrás não
// responde a teclas.
const MODAL_LAYER_SELECTOR =
  '[aria-modal="true"], dialog[open], [data-modal-layer]';

export function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.matches(TEXT_ENTRY_SELECTOR);
}

export function isSpaceOwner(target: EventTarget | null): boolean {
  return target instanceof Element && target.matches(SPACE_OWNER_SELECTOR);
}

export function isModalLayerOpen(): boolean {
  return document.querySelector(MODAL_LAYER_SELECTOR) !== null;
}

export function hasModifierKey(event: KeyboardEvent): boolean {
  return event.ctrlKey || event.altKey || event.metaKey || event.shiftKey;
}
