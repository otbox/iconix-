import {
  CloudOff,
  Flame,
  RotateCw,
  Shapes,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Button } from '../../../../components/Button/Button.js';
import { useCart } from '../../../cart/useCart.js';
import { StoreStatusBanner } from '../../../store/components/StoreStatusBanner/StoreStatusBanner.js';
import { WarrantyCard } from '../../../store/components/WarrantyCard/WarrantyCard.js';
import {
  filterByCategory,
  filterBySubcategory,
  listCategories,
  listSubcategories,
} from '../../filterByCategory.js';
import {
  shouldFocusSearchResults,
  useCatalogFilters,
} from '../../hooks/useCatalogFilters.js';
import { useCatalogProducts } from '../../hooks/useCatalogProducts.js';
import { useCategoryOrder } from '../../hooks/useCategoryOrder.js';
import { filterBySearchTerm } from '../../searchProducts.js';
import type { CatalogProduct } from '../../types.js';
import {
  CategoryFilter,
  type CategoryFilterHandle,
  CategoryFilterSkeleton,
} from '../CategoryFilter/CategoryFilter.js';
import { LookingForMoreCard } from '../LookingForMoreCard/LookingForMoreCard.js';
import { MostSearchedProducts } from '../MostSearchedProducts/MostSearchedProducts.js';
import {
  ProductGrid,
  ProductGridSkeleton,
} from '../ProductGrid/ProductGrid.js';
import { ShowcaseMessage } from '../ShowcaseMessage/ShowcaseMessage.js';
import { SubcategoryFilter } from '../SubcategoryFilter/SubcategoryFilter.js';
import styles from './ProductShowcase.module.css';

type ActiveFilters = {
  category: string | null;
  subcategory: string | null;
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
function describeFilters({
  category,
  subcategory,
  searchTerm,
}: ActiveFilters): string {
  const searchDescription = searchTerm ? ` para "${searchTerm}"` : '';
  const categoryDescription = category ? ` em ${category}` : '';
  const subcategoryDescription = subcategory ? `, ${subcategory}` : '';
  return `${searchDescription}${categoryDescription}${subcategoryDescription}`;
}

function getSectionTitle(
  { category, subcategory, searchTerm }: ActiveFilters,
  showsHighlights: boolean,
): string {
  if (category && subcategory) return `${category}: ${subcategory}`;
  if (category) return category;
  if (searchTerm) return 'Resultados da busca';
  return showsHighlights ? 'Destaques da Semana' : 'Todos os produtos';
}

// Destaque manual, marcado no ERP. Só vale para a vitrine sem filtro: com
// categoria ou busca, o resultado traz todos os produtos que batem.
function listFeatured(products: CatalogProduct[]): CatalogProduct[] {
  return products.filter((product) => product.isFeatured === true);
}

// Sem filtro, o título ("Destaques da Semana" ou, sem nenhum destaque,
// "Todos os produtos") fica visível, com a contagem ao lado. Com filtro ou
// busca, só a linha do resultado.
// Sem resultado, nada acima do painel, como no Figma: a contagem continua no
// DOM só para o leitor de tela.
function getSectionHeaderClassName(
  isFiltered: boolean,
  hasResults: boolean,
): string {
  if (!isFiltered) return `${styles.sectionHeader} ${styles.highlightsHeader}`;
  if (!hasResults) return 'visually-hidden';
  return `${styles.sectionHeader} ${styles.resultsHeader}`;
}

export function ProductShowcase() {
  const titleId = useId();
  // Botões como "Tentar novamente", "Limpar busca" e os selos de filtro somem
  // no próprio clique. Antes disso o foco vai para algo que continua na tela
  // (a vitrine ou o título da seção), senão ele cairia no começo da página.
  const showcaseRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const categoryFilterRef = useRef<CategoryFilterHandle>(null);
  const { state: navigationState } = useLocation();
  const { state, retry } = useCatalogProducts();
  // Ordem dos chips vinda da API; enquanto não chega (ou se falhar), ordem
  // alfabética, sem segurar a vitrine.
  const categoryOrder = useCategoryOrder();
  const {
    category,
    subcategory,
    searchTerm,
    selectCategory,
    selectSubcategory,
    search,
    clearFilters,
  } = useCatalogFilters();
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

  function clearSubcategory() {
    titleRef.current?.focus();
    selectSubcategory(null);
  }

  // "Ver todas" do card "Procurando mais?": a vitrine volta sem filtro.
  function showAllProducts() {
    titleRef.current?.focus();
    clearFilters();
  }

  // "Ver todas as categorias" da busca sem resultado: tira os filtros e leva
  // o foco ao chip "Todos", para o cliente escolher outra categoria.
  function showAllCategories() {
    categoryFilterRef.current?.focusChip(null);
    clearFilters();
  }

  function retryLoading() {
    showcaseRef.current?.focus();
    retry();
  }

  // A faixa da loja, o título da vitrine e o card de garantia são
  // só da vitrine sem filtro, como no Figma. A faixa já aparece enquanto os
  // produtos carregam, para a grade não pular quando eles chegam.
  const storeBanner = !isFiltered && (
    <StoreStatusBanner className={styles.storeBanner} />
  );
  // Com filtro ou busca, a grade fica mais perto da linha do resultado.
  const sectionClassName = isFiltered
    ? `${styles.section} ${styles.filteredSection}`
    : styles.section;

  function renderContent() {
    if (state.status === 'loading') {
      // Mesma estrutura da vitrine carregada (chips, cabeçalho e grade), para
      // a grade não pular para baixo quando os produtos chegam.
      return (
        <>
          <CategoryFilterSkeleton />
          {storeBanner}
          <div className={sectionClassName}>
            <div className={styles.sectionHeader} aria-hidden="true">
              <p
                className={`${isFiltered ? styles.resultsSkeleton : styles.title} ${styles.skeletonTitle}`}
              >
                <span className={styles.skeletonLine} />
              </p>
            </div>
            <ProductGridSkeleton />
          </div>
        </>
      );
    }

    // Erro e catálogo vazio usam o mesmo painel da busca sem resultado. Sem
    // chips acima, ele cola direto no header.
    if (state.status === 'error') {
      return (
        <ShowcaseMessage
          role="alert"
          variant="panel"
          className={styles.panelAtTop}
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
          variant="panel"
          className={styles.panelAtTop}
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
    const categories = listCategories(products, categoryOrder);
    // Categoria sem subcategoria (ou só com produtos sem ela) lista os
    // produtos direto, sem a segunda linha de chips. Uma subcategoria da URL
    // que não existe mais na categoria é ignorada.
    const subcategories = listSubcategories(products, category);
    const activeSubcategory =
      subcategory && subcategories.includes(subcategory) ? subcategory : null;
    const activeFilters = {
      category,
      subcategory: activeSubcategory,
      searchTerm,
    };
    // Sem filtro, a vitrine mostra só os destaques; sem nenhum destaque, em
    // vez de um bloco vazio, mostra todos os produtos.
    const featuredProducts = isFiltered ? [] : listFeatured(products);
    const showsHighlights = featuredProducts.length > 0;
    const visibleProducts = showsHighlights
      ? featuredProducts
      : filterBySearchTerm(
          filterBySubcategory(
            filterByCategory(products, category),
            activeSubcategory,
          ),
          searchTerm,
        );
    const hasResults = visibleProducts.length > 0;
    // Com um número ímpar de produtos, o card "Procurando mais?" ocupa a
    // célula que sobraria vazia na grade de 2 colunas do celular.
    const showsLookingForMore = isFiltered && visibleProducts.length % 2 === 1;

    return (
      <>
        <CategoryFilter
          ref={categoryFilterRef}
          categories={categories}
          selectedCategory={category}
          onSelectCategory={selectCategory}
        />
        {category && subcategories.length > 0 && (
          <SubcategoryFilter
            category={category}
            subcategories={subcategories}
            selectedSubcategory={activeSubcategory}
            onSelectSubcategory={selectSubcategory}
          />
        )}
        {storeBanner}

        <section aria-labelledby={titleId} className={sectionClassName}>
          <div className={getSectionHeaderClassName(isFiltered, hasResults)}>
            {/* Com filtro ou busca o Figma não mostra título, mas ele continua
                para o leitor de tela (e para receber o foco). */}
            <h2
              id={titleId}
              ref={titleRef}
              tabIndex={-1}
              className={isFiltered ? 'visually-hidden' : styles.title}
            >
              {!isFiltered && <Flame className={styles.titleIcon} size={20} />}
              {getSectionTitle(activeFilters, showsHighlights)}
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
              {/* Sem resultado, o painel já tem os botões de limpar. */}
              {hasResults && searchTerm && (
                <button
                  type="button"
                  className={styles.activeFilter}
                  aria-label={`Remover busca "${searchTerm}"`}
                  onClick={clearSearch}
                >
                  “{searchTerm}”
                  <X size={12} />
                </button>
              )}
              {hasResults && category && (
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
                    <X size={12} />
                  </button>
                </>
              )}
              {hasResults && activeSubcategory && (
                <button
                  type="button"
                  className={styles.activeFilter}
                  aria-label={`Remover filtro ${activeSubcategory}`}
                  onClick={clearSubcategory}
                >
                  {activeSubcategory}
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <p role="status" className="visually-hidden">
            {cartAnnouncement}
          </p>

          {hasResults ? (
            <ProductGrid
              products={visibleProducts}
              cartProductIds={cartProductIds}
              onToggleCart={toggleCartItem}
              extraItem={
                showsLookingForMore && (
                  <LookingForMoreCard onShowAll={showAllProducts} />
                )
              }
            />
          ) : (
            <ShowcaseMessage
              variant="panel"
              className={styles.panelBelowChips}
              icon={ShoppingBag}
              title="Nenhum produto disponível"
              description={
                searchTerm
                  ? 'Verifique outra categoria ou pesquise novamente.'
                  : 'Verifique outra categoria ou volte a ver todos os produtos.'
              }
            >
              {searchTerm && (
                <Button onClick={clearSearch}>
                  <RotateCw size={16} />
                  Limpar busca
                </Button>
              )}
              <Button
                variant={searchTerm ? 'tonal' : 'primary'}
                onClick={showAllCategories}
              >
                <Shapes size={16} />
                Ver todas as categorias
              </Button>
            </ShowcaseMessage>
          )}
        </section>

        {!hasResults && (
          <MostSearchedProducts className={styles.mostSearched} />
        )}
        {!isFiltered && <WarrantyCard className={styles.warranty} />}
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
