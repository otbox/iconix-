import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  getShowcaseReturnPath,
  isShowcaseReturnState,
} from '../showcaseReturn.js';

// Props para um <Link> de volta à vitrine ("← Vitrine" e "Voltar para a
// vitrine"). Quando o produto foi aberto por um card, a entrada anterior do
// histórico é a própria vitrine: voltar por ela (navigate(-1)) devolve os
// filtros e a posição da rolagem, sem criar uma entrada repetida. Aberto
// direto por um link compartilhado, não há vitrine antes; aí vale o link.
export function useBackToShowcase() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const cameFromShowcase = isShowcaseReturnState(state);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    // Ctrl/Cmd/Shift + clique ou o botão do meio abrem em outra aba: nesse
    // caso o link segue o comportamento normal.
    const opensElsewhere =
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey;
    if (!cameFromShowcase || opensElsewhere) return;

    event.preventDefault();
    navigate(-1);
  }

  return { to: getShowcaseReturnPath(state), onClick: handleClick };
}
