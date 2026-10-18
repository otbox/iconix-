import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { getShowcaseCategoryPath } from '../../hooks/useCatalogFilters.js';
import type { CatalogProduct } from '../../types.js';
import { ProductSuggestionCard } from '../ProductSuggestions/ProductSuggestions.js';
import styles from './CategoryCarousel.module.css';

// O carrossel é uma prévia: o resto da categoria fica no "Ver todas".
export const CAROUSEL_PRODUCT_LIMIT = 12;

type CategoryCarouselProps = {
  category: string;
  products: CatalogProduct[];
};

type ScrollEdges = {
  atStart: boolean;
  atEnd: boolean;
};

// Folga de 1px: com zoom, o scrollLeft pode parar em frações e nunca chegar
// exatamente ao fim.
const EDGE_TOLERANCE = 1;

function readScrollEdges(list: HTMLElement): ScrollEdges {
  const { scrollLeft, scrollWidth, clientWidth } = list;
  return {
    atStart: scrollLeft <= EDGE_TOLERANCE,
    atEnd: scrollLeft + clientWidth >= scrollWidth - EDGE_TOLERANCE,
  };
}

// Uma linha de produtos da categoria que rola para o lado (página
// Categorias). No celular, o cliente arrasta; no computador, as setas
// passam uma "página" de cards. O "Ver todas" abre a vitrine já filtrada.
export function CategoryCarousel({
  category,
  products,
}: CategoryCarouselProps) {
  const titleId = useId();
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState<ScrollEdges>({
    atStart: true,
    atEnd: false,
  });
  const visibleProducts = products.slice(0, CAROUSEL_PRODUCT_LIMIT);

  const updateEdges = useCallback(() => {
    if (listRef.current) setEdges(readScrollEdges(listRef.current));
  }, []);

  // Com poucos produtos a linha cabe inteira, e as duas setas ficam
  // desligadas. A largura muda ao girar o celular ou redimensionar a janela.
  useEffect(() => {
    updateEdges();
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [updateEdges, visibleProducts.length]);

  function scrollByPage(direction: 1 | -1) {
    const list = listRef.current;
    if (!list) return;
    // Quase a largura visível: o último card de uma página aparece de novo
    // no começo da próxima, para o cliente não perder a referência.
    list.scrollBy({ left: direction * list.clientWidth * 0.9 });
  }

  return (
    <section aria-labelledby={titleId} className={styles.carousel}>
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {category}
        </h2>
        <div className={styles.actions}>
          <div className={styles.arrows}>
            <button
              type="button"
              className={styles.arrow}
              aria-label={`Produtos anteriores em ${category}`}
              aria-controls={listId}
              disabled={edges.atStart}
              onClick={() => scrollByPage(-1)}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className={styles.arrow}
              aria-label={`Próximos produtos em ${category}`}
              aria-controls={listId}
              disabled={edges.atEnd}
              onClick={() => scrollByPage(1)}
            >
              <ChevronRight size={20} />
            </button>
          </div>
          <Link
            to={getShowcaseCategoryPath(category)}
            className={styles.seeAll}
          >
            {/* O espaço fica fora do trecho escondido: dentro dele, alguns
                leitores de tela o descartam e juntam as palavras. */}
            Ver todas <span className="visually-hidden">em {category}</span>
          </Link>
        </div>
      </div>
      <ul
        id={listId}
        ref={listRef}
        className={styles.list}
        aria-label={`Produtos em ${category}`}
        onScroll={updateEdges}
      >
        {visibleProducts.map((product) => (
          <li key={product.id} className={styles.item}>
            <ProductSuggestionCard product={product} showCategory={false} />
          </li>
        ))}
      </ul>
    </section>
  );
}
