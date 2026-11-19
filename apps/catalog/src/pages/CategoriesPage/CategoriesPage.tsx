import { CloudOff, ShoppingBag } from 'lucide-react';
import { useId, useRef } from 'react';
import { Button } from '../../components/Button/Button.js';
import { CategoryCarousel } from '../../features/products/components/CategoryCarousel/CategoryCarousel.js';
import { ProductGridSkeleton } from '../../features/products/components/ProductGrid/ProductGrid.js';
import { ShowcaseMessage } from '../../features/products/components/ShowcaseMessage/ShowcaseMessage.js';
import { groupByCategory } from '../../features/products/filterByCategory.js';
import { useCatalogProducts } from '../../features/products/hooks/useCatalogProducts.js';
import { useCategoryOrder } from '../../features/products/hooks/useCategoryOrder.js';
import styles from './CategoriesPage.module.css';

// Um carrossel por categoria, com os mesmos produtos da vitrine. As
// categorias vêm dos produtos do catálogo: categoria sem produto não aparece.
export function CategoriesPage() {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { state, retry } = useCatalogProducts();
  // Mesma ordem dos chips da vitrine (API; alfabética sem ela).
  const categoryOrder = useCategoryOrder();

  // O "Tentar novamente" some no clique: o foco vai para o título, que
  // continua na tela, em vez de cair no começo da página.
  function retryLoading() {
    titleRef.current?.focus();
    retry();
  }

  function renderContent() {
    if (state.status === 'loading') {
      return <ProductGridSkeleton />;
    }

    if (state.status === 'error') {
      return (
        <ShowcaseMessage
          role="alert"
          icon={CloudOff}
          title="Não foi possível carregar as categorias"
          description="Verifique sua conexão e tente novamente."
        >
          <Button onClick={retryLoading}>Tentar novamente</Button>
        </ShowcaseMessage>
      );
    }

    const groups = groupByCategory(state.products, categoryOrder);
    if (groups.length === 0) {
      return (
        <ShowcaseMessage
          icon={ShoppingBag}
          title="Ainda não há produtos no catálogo"
          description="Volte em breve para conferir as novidades da loja."
        />
      );
    }

    return groups.map(({ category, products }) => (
      <CategoryCarousel
        key={category}
        category={category}
        products={products}
      />
    ));
  }

  return (
    <section aria-labelledby={titleId} className={styles.page}>
      <title>Categorias | Loja ES</title>
      {/* tabIndex -1: recebe o foco por código no "Tentar novamente", sem
          entrar na ordem do Tab. */}
      <h1 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>
        Categorias
      </h1>
      {renderContent()}
    </section>
  );
}
