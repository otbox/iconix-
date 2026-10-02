import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { ROUTE_PATHS } from '../../../routePaths.js';

// Os filtros da vitrine ficam na URL (/?categoria=Vestuário&busca=casaco) para o
// botão "voltar" do celular funcionar e para dar para compartilhar o link.
const FILTER_PARAMS = {
  category: 'categoria',
  searchTerm: 'busca',
} as const;

type FilterChanges = {
  category?: string | null;
  searchTerm?: string;
};

// Marca a navegação feita por uma busca de outra página (ex.: do carrinho):
// a vitrine leva o foco para o título dos resultados quando eles carregam.
type SearchResultsNavigationState = {
  focusSearchResults: true;
};

const SEARCH_RESULTS_NAVIGATION_STATE: SearchResultsNavigationState = {
  focusSearchResults: true,
};

export function shouldFocusSearchResults(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as SearchResultsNavigationState).focusSearchResults === true
  );
}

export function useCatalogFilters() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isOnShowcase = pathname === ROUTE_PATHS.home;

  const category = isOnShowcase
    ? searchParams.get(FILTER_PARAMS.category)
    : null;
  // trim também na leitura: um link editado à mão com ?busca=%20%20 não vira
  // uma busca ativa vazia.
  const searchTerm = isOnShowcase
    ? (searchParams.get(FILTER_PARAMS.searchTerm) ?? '').trim()
    : '';

  function updateFilters(changes: FilterChanges) {
    // Fora da vitrine (ex.: na página de um produto) a busca começa do zero.
    const nextParams = new URLSearchParams(isOnShowcase ? searchParams : '');

    if (changes.category !== undefined) {
      setOrDelete(nextParams, FILTER_PARAMS.category, changes.category);
    }
    if (changes.searchTerm !== undefined) {
      setOrDelete(nextParams, FILTER_PARAMS.searchTerm, changes.searchTerm);
    }

    const search = nextParams.toString();
    // Repetir o filtro que já está ativo (ex.: tocar em 'Todos' com 'Todos'
    // selecionado) não cria uma entrada nova igual no histórico do navegador.
    if (isOnShowcase && search === searchParams.toString()) return;

    // Trocar a categoria (chips e selos, que ficam no topo da vitrine) não
    // volta para o topo. A busca vem do header, que fica grudado no topo em
    // qualquer ponto da rolagem: ela sempre mostra o resultado do começo.
    const keepsScroll = isOnShowcase && changes.searchTerm === undefined;

    navigate(
      { pathname: ROUTE_PATHS.home, search: search ? `?${search}` : '' },
      {
        preventScrollReset: keepsScroll,
        state: isOnShowcase ? undefined : SEARCH_RESULTS_NAVIGATION_STATE,
      },
    );
  }

  return {
    category,
    searchTerm,
    selectCategory: (nextCategory: string | null) =>
      updateFilters({ category: nextCategory }),
    search: (nextSearchTerm: string) =>
      updateFilters({ searchTerm: nextSearchTerm.trim() }),
  };
}

function setOrDelete(
  params: URLSearchParams,
  name: string,
  value: string | null,
) {
  if (value) {
    params.set(name, value);
  } else {
    params.delete(name);
  }
}
