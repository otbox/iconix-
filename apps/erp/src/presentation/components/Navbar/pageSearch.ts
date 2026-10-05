// O "F2 Catálogo" do topo leva o foco à busca da página atual. Cada página
// marca o seu campo de busca com este atributo (`data-page-search`); assim o
// F2 fica num lugar só, a moldura, e funciona do mesmo jeito em todas.
const PAGE_SEARCH_SELECTOR = '[data-page-search]';

const RETRY_INTERVAL_MS = 50;
const MAX_ATTEMPTS = 20;

export function focusPageSearch(): boolean {
  const search = document.querySelector<HTMLElement>(PAGE_SEARCH_SELECTOR);
  if (!search) return false;
  search.focus();
  return true;
}

// Depois de trocar de página, a busca só existe quando a página nova termina
// de montar: tenta por até um segundo. Devolve a função que desiste antes.
export function focusPageSearchWhenReady(): () => void {
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const attempt = () => {
    attempts += 1;
    if (focusPageSearch() || attempts >= MAX_ATTEMPTS) return;
    timer = setTimeout(attempt, RETRY_INTERVAL_MS);
  };
  timer = setTimeout(attempt, 0);
  return () => clearTimeout(timer);
}
