import { Link, useParams } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';

export function ProductDetailsPage() {
  const { productId } = useParams();

  return (
    <>
      <h1>Produto {productId}</h1>
      <p>Os detalhes do produto ainda estão em construção.</p>
      <p>
        <Link to={ROUTE_PATHS.products}>Voltar para os produtos</Link>
      </p>
    </>
  );
}
