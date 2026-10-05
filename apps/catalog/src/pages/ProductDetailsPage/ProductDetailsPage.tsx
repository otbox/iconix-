import { CloudOff, PackageSearch } from 'lucide-react';
import { useRef } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '../../components/Button/Button.js';
import { getButtonClassName } from '../../components/Button/buttonClassName.js';
import { OutOfStockDetails } from '../../features/products/components/OutOfStockDetails/OutOfStockDetails.js';
import {
  ProductDetails,
  ProductDetailsSkeleton,
} from '../../features/products/components/ProductDetails/ProductDetails.js';
import { ShowcaseMessage } from '../../features/products/components/ShowcaseMessage/ShowcaseMessage.js';
import { useBackToShowcase } from '../../features/products/hooks/useBackToShowcase.js';
import { useCatalogProducts } from '../../features/products/hooks/useCatalogProducts.js';
import { getProductExtras } from '../../features/products/placeholders/productExtras.js';
import styles from './ProductDetailsPage.module.css';

export function ProductDetailsPage() {
  const { productId } = useParams();
  const backToShowcase = useBackToShowcase();
  // "Tentar novamente" some no próprio clique; antes disso o foco vai para a
  // página, que continua na tela, em vez de cair no começo do documento.
  const pageRef = useRef<HTMLDivElement>(null);
  // O backend ainda não tem GET /catalog/products/:id, então a página usa a
  // mesma lista da vitrine e procura o produto nela. Trocar por uma busca
  // direta quando o endpoint existir.
  const { state, retry } = useCatalogProducts();

  function retryLoading() {
    pageRef.current?.focus();
    retry();
  }

  function renderContent() {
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
          <Button onClick={retryLoading}>Tentar novamente</Button>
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
          <Link {...backToShowcase} className={getButtonClassName('primary')}>
            Voltar para a vitrine
          </Link>
        </ShowcaseMessage>
      );
    }

    // Dado provisório: o estoque vem de placeholders/ até o backend mandar o
    // stockStatus e devolver os produtos esgotados.
    if (getProductExtras(product).stockStatus === 'out_of_stock') {
      return (
        <OutOfStockDetails product={product} catalogProducts={state.products} />
      );
    }

    return <ProductDetails product={product} />;
  }

  // tabIndex -1: recebe o foco por código, sem entrar na ordem do Tab.
  return (
    <div ref={pageRef} tabIndex={-1} className={styles.page}>
      {renderContent()}
    </div>
  );
}
