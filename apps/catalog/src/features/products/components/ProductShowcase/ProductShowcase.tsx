import { CloudOff, ShoppingBag, X } from 'lucide-react';
import { useId } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '../../../../components/Button/Button.js';
import { filterByCategory, listCategories } from '../../filterByCategory.js';
import { useCatalogProducts } from '../../hooks/useCatalogProducts.js';
import { CategoryFilter } from '../CategoryFilter/CategoryFilter.js';
import {
  ProductGrid,
  ProductGridSkeleton,
} from '../ProductGrid/ProductGrid.js';
import { ShowcaseMessage } from '../ShowcaseMessage/ShowcaseMessage.js';
import styles from './ProductShowcase.module.css';

// A categoria fica na URL (?categoria=Vestuário) para o botão "voltar" do
// celular funcionar e para dar para compartilhar o link já filtrado.
const CATEGORY_SEARCH_PARAM = 'categoria';

function describeTotal(productCount: number): string {
  return productCount === 1 ? '1 item' : `${productCount} itens`;
}

function describeFilteredTotal(productCount: number): string {
  return productCount === 1
    ? '1 produto encontrado em'
    : `${productCount} produtos encontrados em`;
}

export function ProductShowcase() {
  const titleId = useId();
  const { state, retry } = useCatalogProducts();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCategory = searchParams.get(CATEGORY_SEARCH_PARAM);

  function selectCategory(category: string | null) {
    // Filtrar é uma interação dentro da mesma página: não volta para o topo.
    setSearchParams(category ? { [CATEGORY_SEARCH_PARAM]: category } : {}, {
      preventScrollReset: true,
    });
  }

  if (state.status === 'loading') {
    return <ProductGridSkeleton />;
  }

  if (state.status === 'error') {
    return (
      <ShowcaseMessage
        role="alert"
        icon={CloudOff}
        title="Não foi possível carregar os produtos"
        description="Verifique sua conexão e tente novamente."
      >
        <Button onClick={retry}>Tentar novamente</Button>
      </ShowcaseMessage>
    );
  }

  if (state.products.length === 0) {
    return (
      <ShowcaseMessage
        icon={ShoppingBag}
        title="Ainda não há produtos no catálogo"
        description="Volte em breve para conferir as novidades da loja."
      />
    );
  }

  const categories = listCategories(state.products);
  const visibleProducts = filterByCategory(state.products, selectedCategory);

  return (
    <>
      <CategoryFilter
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={selectCategory}
      />

      <section aria-labelledby={titleId} className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 id={titleId} className={styles.title}>
            {selectedCategory ?? 'Todos os produtos'}
          </h2>
          {/* O resumo é uma região "status": o leitor de tela anuncia o
              texto quando ele muda. Por isso o botão de remover o filtro
              fica fora dele, e a categoria entra só como texto oculto. */}
          <div className={styles.summary}>
            <p role="status">
              {selectedCategory ? (
                <>
                  {describeFilteredTotal(visibleProducts.length)}{' '}
                  <span className="visually-hidden">{selectedCategory}</span>
                </>
              ) : (
                describeTotal(visibleProducts.length)
              )}
            </p>
            {selectedCategory && (
              <button
                type="button"
                className={styles.activeFilter}
                aria-label={`Remover filtro ${selectedCategory}`}
                onClick={() => selectCategory(null)}
              >
                {selectedCategory}
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {visibleProducts.length > 0 ? (
          <ProductGrid products={visibleProducts} />
        ) : (
          <ShowcaseMessage
            icon={ShoppingBag}
            title="Nenhum produto disponível"
            description="Verifique outra categoria ou volte a ver todos os produtos."
          >
            <Button onClick={() => selectCategory(null)}>
              Ver todos os produtos
            </Button>
          </ShowcaseMessage>
        )}
      </section>
    </>
  );
}
