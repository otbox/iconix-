import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../../routePaths.js';

export function NotFoundPage() {
  return (
    <div style={{ textAlign: 'center', padding: '4rem 2rem' }}>
      <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
        Página não encontrada
      </h2>
      <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>
        O endereço acessado não existe.
      </p>
      <Link
        to={ROUTE_PATHS.home}
        style={{
          padding: '0.5rem 1.25rem',
          background: 'var(--color-primary)',
          color: 'var(--color-primary-text)',
          borderRadius: 'var(--radius-sm)',
          fontWeight: 600,
          fontSize: '0.9375rem',
        }}
      >
        Voltar ao início
      </Link>
    </div>
  );
}
