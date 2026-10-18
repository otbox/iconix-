import type { Request } from 'express';

/** O que o topo do ERP mostra: { name: "Sergio", role: "Administrador" }. */
export interface UserProfile {
  name: string;
  role: string;
}

export interface AuthenticatedUser extends UserProfile {
  id: string;
}

export interface AccessTokenPayload {
  sub: string;
  name: string;
  role: string;
}

export interface IssuedSession {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
}

/** Requisição que passou pelo JwtAuthGuard. */
export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };
