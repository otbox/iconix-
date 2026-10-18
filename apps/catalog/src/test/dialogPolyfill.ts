// O jsdom não implementa o <dialog> modal (showModal e close). Este polyfill
// imita só o que os componentes usam do navegador: abrir com o atributo
// open, levar o foco ao primeiro controle, fechar com o Esc (evento cancel,
// que pode ser cancelado) e avisar com o evento close. Não deixa o resto da
// página inerte: os testes conferem o foco, e não o Tab preso na caixa.
const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const openModals: HTMLDialogElement[] = [];

if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(
    this: HTMLDialogElement,
  ) {
    if (this.open) return;
    this.open = true;
    openModals.push(this);
    this.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
  };

  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.open = false;
    const modalIndex = openModals.indexOf(this);
    if (modalIndex !== -1) openModals.splice(modalIndex, 1);
    this.dispatchEvent(new Event('close'));
  };

  document.addEventListener('keydown', (event) => {
    const topModal = openModals.at(-1);
    if (event.key !== 'Escape' || !topModal) return;

    const cancelEvent = new Event('cancel', { cancelable: true });
    if (topModal.dispatchEvent(cancelEvent)) topModal.close();
  });
}
