// Access token curto: um token vazado só serve por 15 minutos. O ERP troca
// por outro sozinho, usando o refresh token.
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

// Quem abre o ERP pelo menos uma vez por semana não precisa digitar a senha
// de novo: cada uso troca o refresh token por um novo, com mais 7 dias.
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_TOKEN_BYTES = 32;

// O refresh token vive só neste cookie httpOnly, que o JavaScript da página
// não lê, e só é enviado para as rotas de login (/api/v1/auth/*).
export const REFRESH_COOKIE_NAME = 'iconix_refresh';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';

// Perfil como aparece no topo do ERP.
export const ADMIN_ROLE = 'Administrador';
