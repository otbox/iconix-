import { CloudOff, PackageSearch } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router';
import { Button } from '../../components/Button/Button.js';
import { getButtonClassName } from '../../components/Button/buttonClassName.js';
import {
  ProductDetails,
  ProductDetailsSkeleton,
} from '../../features/products/components/ProductDetails/ProductDetails.js';
import { ShowcaseMessage } from '../../features/products/components/ShowcaseMessage/ShowcaseMessage.js';
import { useCatalogProducts } from '../../features/products/hooks/useCatalogProducts.js';
import { getShowcaseReturnPath } from '../../features/products/showcaseReturn.js';

export function ProductDetailsPage() {
  const { productId } = useParams();
  const { state: navigationState } = useLocation();
  // O backend ainda não tem GET /catalog/products/:id, então a página usa a
  // mesma lista da vitrine e procura o produto nela. Trocar por uma busca
  // direta quando o endpoint existir.
  const { state, retry } = useCatalogProducts();

  if (state.status === 'loading') {
    return <ProductDetailsSkeleton />;
  }

  if (state.status === 'error') {
    return (
      <ShowcaseMessage
        role="alert"
        titleElement="h1"
        icon={CloudOff}
        title="Não foi possível carregar o produto"
        description="Verifique sua conexão e tente novamente."
      >
        <Button onClick={retry}>Tentar novamente</Button>
      </ShowcaseMessage>
    );
  }

  const product = state.products.find(({ id }) => id === productId);

  if (!product) {
    return (
      <ShowcaseMessage
        titleElement="h1"
        icon={PackageSearch}
        title="Produto não encontrado"
        description="Ele pode ter saído do catálogo. Confira os outros produtos da loja."
      >
        <Link
          to={getShowcaseReturnPath(navigationState)}
          className={getButtonClassName('primary')}
        >
          Voltar para a vitrine
        </Link>
      </ShowcaseMessage>
    );
  }

  return <ProductDetails product={product} />;
}
