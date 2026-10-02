import type { To } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';

// O card leva junto a query da vitrine (?categoria=&busca=) ao abrir um
// produto, para o "← Vitrine" devolver o cliente para a mesma vitrine
// filtrada. Não usamos navigate(-1) porque o produto também pode ser aberto
// direto por um link compartilhado, sem vitrine anterior no histórico.
type ShowcaseReturnState = {
  showcaseSearch: string;
};

export function createShowcaseReturnState(
  showcaseSearch: string,
): ShowcaseReturnState {
  return { showcaseSearch };
}

function isShowcaseReturnState(state: unknown): state is ShowcaseReturnState {
  return (
    typeof state === 'object' &&
    state !== null &&
    typeof (state as ShowcaseReturnState).showcaseSearch === 'string'
  );
}

// O state da navegação é `unknown` (pode vir de qualquer lugar), por isso a
// checagem antes de usar.
export function getShowcaseReturnPath(state: unknown): To {
  return {
    pathname: ROUTE_PATHS.home,
    search: isShowcaseReturnState(state) ? state.showcaseSearch : '',
  };
}
