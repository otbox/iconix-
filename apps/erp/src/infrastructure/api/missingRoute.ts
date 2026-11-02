import { hasBackendStatus, HTTP_STATUS } from './backendApi.js';

// Os adaptadores provisórios (extras do produto) usam o 404 para saber que o
// backend ainda não tem a rota.

/**
 * 404 numa rota que cita um produto, onde ele também quer dizer "produto não
 * encontrado". Só a resposta do NestJS para rota desconhecida ("Cannot GET
 * ...") conta como rota que não existe: o produto excluído continua sendo
 * erro, e não vira dado provisório.
 */
export function isUnknownRoute(error: unknown): boolean {
  return (
    hasBackendStatus(error, HTTP_STATUS.NOT_FOUND) &&
    error.message.startsWith('Cannot ')
  );
}
