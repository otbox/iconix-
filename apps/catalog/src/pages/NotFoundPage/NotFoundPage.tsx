import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';

export function NotFoundPage() {
  return (
    <>
      <h1>Página não encontrada</h1>
      <p>O endereço acessado não existe.</p>
      <p>
        <Link to={ROUTE_PATHS.home}>Voltar para o início</Link>
      </p>
    </>
  );
}
