import { hasBackendStatus, HTTP_STATUS } from './backendApi.js';

// Os adaptadores provisórios (estoque e extras do produto) usam o 404 para
// saber que o backend ainda não tem a rota, como o categoryApi.ts.

/** 404 numa rota de lista, que só falta quando a rota não existe. */
export function isMissingRoute(error: unknown): boolean {
  return hasBackendStatus(error, HTTP_STATUS.NOT_FOUND);
}

/**
 * 404 numa rota que cita um produto, onde ele também quer dizer "produto não
 * encontrado". Só a resposta do NestJS para rota desconhecida ("Cannot POST
 * /api/v1/stock/movements") conta como rota que não existe: o produto
 * excluído continua sendo erro, e não vira dado provisório.
 */
export function isUnknownRoute(error: unknown): boolean {
  return (
    hasBackendStatus(error, HTTP_STATUS.NOT_FOUND) &&
    error.message.startsWith('Cannot ')
  );
}
