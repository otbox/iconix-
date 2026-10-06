// Maior valor de uma coluna `int` (int4) do Postgres. Acima disso o banco
// recusa com "integer out of range", então os DTOs barram antes com 400.
export const INT4_MAX = 2_147_483_647;
