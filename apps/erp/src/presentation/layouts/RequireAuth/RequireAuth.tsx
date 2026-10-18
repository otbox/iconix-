import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../../../application/session/authContext.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { SessionLoading } from '../../components/SessionLoading/SessionLoading.js';

// Sem login, qualquer página do ERP leva ao login, que volta para ela depois
// de entrar (state.from).
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <SessionLoading />;
  if (status === 'anonymous') {
    return (
      <Navigate to={ROUTE_PATHS.login} replace state={{ from: location }} />
    );
  }
  return children;
}
