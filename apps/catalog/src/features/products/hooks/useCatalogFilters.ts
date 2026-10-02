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

    navigate(
      { pathname: ROUTE_PATHS.home, search: search ? `?${search}` : '' },
      // Filtrar dentro da vitrine não volta para o topo; vir de outra
      // página, sim.
      { preventScrollReset: isOnShowcase },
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
