import { requestBackend } from '../../../services/backendApi.js';

export const CATALOG_SEARCHES_PATH = '/api/v1/catalog/searches';

// Registra a busca para o ranking de mais buscados, sem esperar a resposta:
// a vitrine não depende dela, então uma falha não aparece nem trava nada.
// keepalive: a requisição continua se a navegação descartar a página.
export function recordCatalogSearch(term: string): void {
  requestBackend(CATALOG_SEARCHES_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ term }),
    keepalive: true,
  }).catch(() => {});
}
