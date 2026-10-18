import type { To } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';

// O card leva junto a query da vitrine (?categoria=&busca=) ao abrir um
// produto. Esse state também indica que a vitrine é a entrada anterior do
// histórico (ver useBackToShowcase). Sem ele, o produto foi aberto direto
// por um link compartilhado, e o "← Vitrine" vai para a vitrine pelo link.
type ShowcaseReturnState = {
  showcaseSearch: string;
};

export function createShowcaseReturnState(
  showcaseSearch: string,
): ShowcaseReturnState {
  return { showcaseSearch };
}

export function isShowcaseReturnState(
  state: unknown,
): state is ShowcaseReturnState {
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
