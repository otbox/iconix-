import { CloudOff, ShoppingBag, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Button } from '../../../../components/Button/Button.js';
import { useCart } from '../../../cart/useCart.js';
import { filterByCategory, listCategories } from '../../filterByCategory.js';
import {
  shouldFocusSearchResults,
  useCatalogFilters,
} from '../../hooks/useCatalogFilters.js';
import { useCatalogProducts } from '../../hooks/useCatalogProducts.js';
import { filterBySearchTerm } from '../../searchProducts.js';
import type { CatalogProduct } from '../../types.js';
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

// Chips de mentira no esqueleto, para reservar a linha dos filtros.
const SKELETON_CHIP_COUNT = 3;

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
  // Botões como "Tentar novamente", "Limpar busca" e os selos de filtro somem
  // no próprio clique. Antes disso o foco vai para algo que continua na tela
  // (a vitrine ou o título da seção), senão ele cairia no começo da página.
  const showcaseRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { state: navigationState } = useLocation();
  const { state, retry } = useCatalogProducts();
  const { category, searchTerm, selectCategory, search } = useCatalogFilters();
  const activeFilters = { category, searchTerm };
  const isFiltered = Boolean(category || searchTerm);
  const focusesResults = shouldFocusSearchResults(navigationState);
  const { items: cartItems, addItem, removeItem } = useCart();
  const cartProductIds = new Set(cartItems.map((item) => item.productId));
  // Aviso para o leitor de tela: o foco continua no botão do card, então
  // sem ele quem não enxerga não saberia que o carrinho mudou.
  const [cartAnnouncement, setCartAnnouncement] = useState('');

  function toggleCartItem(product: CatalogProduct) {
    if (cartProductIds.has(product.id)) {
      removeItem(product.id);
      setCartAnnouncement(`${product.name} removido do carrinho`);
    } else {
      addItem(product.id);
      setCartAnnouncement(`${product.name} adicionado ao carrinho`);
    }
  }

  // Busca feita em outra página: a vitrine monta do zero, com o resumo já
  // preenchido, e o leitor de tela não anunciaria nada. O foco no título
  // dos resultados avisa que a página mudou.
  useEffect(() => {
    if (focusesResults && state.status === 'success') {
      titleRef.current?.focus();
    }
  }, [focusesResults, state.status]);

  function clearSearch() {
    titleRef.current?.focus();
    search('');
  }

  function clearCategory() {
    titleRef.current?.focus();
    selectCategory(null);
  }

  function retryLoading() {
    showcaseRef.current?.focus();
    retry();
  }

  function renderContent() {
    if (state.status === 'loading') {
      // Mesma estrutura da vitrine carregada (chips, cabeçalho e grade), para
      // a grade não pular para baixo quando os produtos chegam.
      return (
        <>
          <div className={styles.skeletonChips} aria-hidden="true">
            {Array.from({ length: SKELETON_CHIP_COUNT }, (_, index) => (
              <span key={index} className={styles.skeletonChip} />
            ))}
          </div>
          <div className={styles.section}>
            <div className={styles.sectionHeader} aria-hidden="true">
              <p className={`${styles.title} ${styles.skeletonTitle}`}>
                <span className={styles.skeletonLine} />
              </p>
            </div>
            <ProductGridSkeleton />
          </div>
        </>
      );
    }

    if (state.status === 'error') {
      return (
        <ShowcaseMessage
          role="alert"
          icon={CloudOff}
          title="Não foi possível carregar os produtos"
          description="Verifique sua conexão e tente novamente."
        >
          <Button onClick={retryLoading}>Tentar novamente</Button>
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

    return renderProducts(state.products);
  }

  function renderProducts(products: CatalogProduct[]) {
    // Os chips usam todas as categorias do catálogo (e não só as do
    // resultado da busca), para não sumirem enquanto o cliente pesquisa.
    const categories = listCategories(products);
    const visibleProducts = filterBySearchTerm(
      filterByCategory(products, category),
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
            <h2
              id={titleId}
              ref={titleRef}
              tabIndex={-1}
              className={styles.title}
            >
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
                  onClick={clearSearch}
                >
                  “{searchTerm}”
                  <X size={14} />
                </button>
              )}
              {category && (
                <>
                  {/* Conector visível como no Figma ('N produtos encontrados
                      em [Eletrônicos ×]'); o leitor de tela já ouve a frase
                      completa na região status. */}
                  <span aria-hidden="true">em</span>
                  <button
                    type="button"
                    className={styles.activeFilter}
                    aria-label={`Remover filtro ${category}`}
                    onClick={clearCategory}
                  >
                    {category}
                    <X size={14} />
                  </button>
                </>
              )}
            </div>
          </div>

          <p role="status" className="visually-hidden">
            {cartAnnouncement}
          </p>

          {visibleProducts.length > 0 ? (
            <ProductGrid
              products={visibleProducts}
              cartProductIds={cartProductIds}
              onToggleCart={toggleCartItem}
            />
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
                <Button onClick={clearSearch}>Limpar busca</Button>
              )}
              {category && (
                <Button
                  variant={searchTerm ? 'tonal' : 'primary'}
                  onClick={clearCategory}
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

  // tabIndex -1: recebe o foco por código (no "Tentar novamente"), sem entrar
  // na ordem do Tab.
  return (
    <div ref={showcaseRef} tabIndex={-1} className={styles.showcase}>
      {renderContent()}
    </div>
  );
}
