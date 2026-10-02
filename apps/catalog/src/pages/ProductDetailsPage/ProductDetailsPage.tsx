import { Link, useParams } from 'react-router';
import { UnderConstruction } from '../../components/UnderConstruction/UnderConstruction.js';
import { ROUTE_PATHS } from '../../routePaths.js';

export function ProductDetailsPage() {
  const { productId } = useParams();

  return (
    <UnderConstruction
      title={`Produto ${productId}`}
      description="Os detalhes do produto ainda estão em construção."
    >
      <Link to={ROUTE_PATHS.home}>Voltar para a vitrine</Link>
    </UnderConstruction>
  );
}
