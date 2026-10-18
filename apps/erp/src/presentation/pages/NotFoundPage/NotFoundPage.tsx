import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { getButtonClassName } from '../../components/Button/buttonClassName.js';

export function NotFoundPage() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 'var(--space-sm)',
        padding: 'var(--space-3xl) var(--space-xl)',
        textAlign: 'center',
      }}
    >
      <h2 style={{ font: 'var(--font-headline-md)' }}>Página não encontrada</h2>
      <p
        style={{
          font: 'var(--font-body-md)',
          color: 'var(--color-on-surface-variant)',
          marginBottom: 'var(--space-sm)',
        }}
      >
        O endereço acessado não existe.
      </p>
      <Link to={ROUTE_PATHS.home} className={getButtonClassName('primary')}>
        Voltar ao início
      </Link>
    </div>
  );
}
