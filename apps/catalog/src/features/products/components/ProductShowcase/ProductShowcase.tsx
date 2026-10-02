import { CloudOff, ShoppingBag, X } from 'lucide-react';
import { useId } from 'react';
import { Button } from '../../../../components/Button/Button.js';
import { filterByCategory, listCategories } from '../../filterByCategory.js';
import { useCatalogFilters } from '../../hooks/useCatalogFilters.js';
import { useCatalogProducts } from '../../hooks/useCatalogProducts.js';
import { filterBySearchTerm } from '../../searchProducts.js';
import { CategoryFilter } from '../CategoryFilter/CategoryFilter.js';
import {
  ProductGrid,
  ProductGridSkeleton,
} from '../ProductGrid/ProductGrid.js';
import { ShowcaseMessage } from '../ShowcaseMessage/ShowcaseMessage.js';
import styles from './ProductShowcase.module.css';

type ActiveFilters = {
  category: string | null;
  searchTerm: string;
};

function describeCount(productCount: number, isFiltered: boolean): string {
  if (!isFiltered) {
    return productCount === 1 ? '1 item' : `${productCount} itens`;
  }
  return productCount === 1
    ? '1 produto encontrado'
    : `${productCount} produtos encontrados`;
}

// Parte do resumo que só o leitor de tela ouve: na tela, os filtros
// aparecem como selos removíveis ao lado da contagem.
function describeFilters({ category, searchTerm }: ActiveFilters): string {
  const searchDescription = searchTerm ? ` para "${searchTerm}"` : '';
  const categoryDescription = category ? ` em ${category}` : '';
  return `${searchDescription}${categoryDescription}`;
}

function getSectionTitle({ category, searchTerm }: ActiveFilters): string {
  if (category) return category;
  if (searchTerm) return 'Resultados da busca';
  return 'Todos os produtos';
}

export function ProductShowcase() {
  const titleId = useId();
  const { state, retry } = useCatalogProducts();
  const { category, searchTerm, selectCategory, search } = useCatalogFilters();
  const activeFilters = { category, searchTerm };
  const isFiltered = Boolean(category || searchTerm);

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

  // Os chips usam todas as categorias do catálogo (e não só as do resultado
  // da busca), para não sumirem enquanto o cliente pesquisa.
  const categories = listCategories(state.products);
  const visibleProducts = filterBySearchTerm(
    filterByCategory(state.products, category),
    searchTerm,
  );

  return (
    <>
      <CategoryFilter
        categories={categories}
        selectedCategory={category}
        onSelectCategory={selectCategory}
      />

      <section aria-labelledby={titleId} className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 id={titleId} className={styles.title}>
            {getSectionTitle(activeFilters)}
          </h2>
          {/* O resumo é uma região "status": o leitor de tela anuncia o
              texto quando ele muda. Por isso os botões de remover filtro
              ficam fora dele, e os filtros entram só como texto oculto. */}
          <div className={styles.summary}>
            <p role="status">
              {describeCount(visibleProducts.length, isFiltered)}
              <span className="visually-hidden">
                {describeFilters(activeFilters)}
              </span>
            </p>
            {searchTerm && (
              <button
                type="button"
                className={styles.activeFilter}
                aria-label={`Remover busca "${searchTerm}"`}
                onClick={() => search('')}
              >
                “{searchTerm}”
                <X size={14} />
              </button>
            )}
            {category && (
              <>
                {/* Conector visível como no Figma ('N produtos encontrados em
                    [Eletrônicos ×]'); o leitor de tela já ouve a frase
                    completa na região status. */}
                <span aria-hidden="true">em</span>
                <button
                  type="button"
                  className={styles.activeFilter}
                  aria-label={`Remover filtro ${category}`}
                  onClick={() => selectCategory(null)}
                >
                  {category}
                  <X size={14} />
                </button>
              </>
            )}
          </div>
        </div>

        {visibleProducts.length > 0 ? (
          <ProductGrid products={visibleProducts} />
        ) : (
          <ShowcaseMessage
            icon={ShoppingBag}
            title="Nenhum produto disponível"
            description={
              searchTerm
                ? 'Verifique outra categoria ou pesquise novamente.'
                : 'Verifique outra categoria ou volte a ver todos os produtos.'
            }
          >
            {searchTerm && (
              <Button onClick={() => search('')}>Limpar busca</Button>
            )}
            {category && (
              <Button
                variant={searchTerm ? 'tonal' : 'primary'}
                onClick={() => selectCategory(null)}
              >
                Ver todas as categorias
              </Button>
            )}
          </ShowcaseMessage>
        )}
      </section>
    </>
  );
}
