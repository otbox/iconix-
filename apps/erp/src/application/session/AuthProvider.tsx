import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { User } from '../../domain/session/session.types.js';
import { onSessionExpired } from '../../infrastructure/api/backendApi.js';
import {
  login as requestLogin,
  logout as requestLogout,
  refreshSession,
} from '../../infrastructure/api/sessionApi.js';
import { AuthContext, type AuthState, type AuthStatus } from './authContext.js';

interface SessionState {
  status: AuthStatus;
  user: User | null;
  connectionFailed: boolean;
}

const CHECKING: SessionState = {
  status: 'checking',
  user: null,
  connectionFailed: false,
};

const ANONYMOUS: SessionState = {
  status: 'anonymous',
  user: null,
  connectionFailed: false,
};

function authenticated(user: User): SessionState {
  return { status: 'authenticated', user, connectionFailed: false };
}

// Sessão do ERP para todas as rotas, a de login inclusive. Ao abrir, tenta
// retomar a sessão pelo cookie de refresh; se ela acabar no meio do uso
// (refresh recusado), volta a ser anônima e a moldura leva ao login.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>(CHECKING);

  useEffect(() => {
    let active = true;
    refreshSession()
      .then((user) => {
        if (active) setSession(user ? authenticated(user) : ANONYMOUS);
      })
      .catch(() => {
        if (active) setSession({ ...ANONYMOUS, connectionFailed: true });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => onSessionExpired(() => setSession(ANONYMOUS)), []);

  const login = useCallback(async (email: string, password: string) => {
    const user = await requestLogin(email, password);
    setSession(authenticated(user));
  }, []);

  const logout = useCallback(async () => {
    try {
      await requestLogout();
    } catch {
      // O token já foi esquecido; o cookie vence sozinho em 7 dias.
    } finally {
      setSession(ANONYMOUS);
    }
  }, []);

  const value = useMemo<AuthState>(
    () => ({ ...session, login, logout }),
    [session, login, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
