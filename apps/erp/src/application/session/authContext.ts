import { createContext, useContext } from 'react';
import type { User } from '../../domain/session/session.types.js';

// checking: conferindo o cookie de refresh ao abrir o ERP.
export type AuthStatus = 'checking' | 'authenticated' | 'anonymous';

export interface AuthState {
  status: AuthStatus;
  user: User | null;
  // O ERP abriu sem conseguir falar com o backend: a tela de login avisa.
  connectionFailed: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error('useAuth precisa estar dentro do AuthProvider.');
  }
  return auth;
}
