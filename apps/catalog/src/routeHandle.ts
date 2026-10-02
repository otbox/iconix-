// Metadados que cada rota pode declarar no `handle` (React Router) e que o
// AppLayout lê com useMatches().
export type AppRouteHandle = {
  // No celular, troca o header da vitrine por uma barra própria com
  // "← Vitrine" e este título, sem a barra de abas no rodapé — como as telas
  // de detalhe do Figma ("Detalhes do Produto").
  detailsBarTitle?: string;
};

export function getDetailsBarTitle(
  handles: readonly unknown[],
): string | undefined {
  for (const handle of handles) {
    const title = (handle as AppRouteHandle | undefined)?.detailsBarTitle;
    if (title) return title;
  }
  return undefined;
}
