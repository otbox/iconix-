import { Flame } from 'lucide-react';
import { useId } from 'react';
import { getMostSearchedProducts } from '../../placeholders/productRankings.js';
import type { CatalogProduct } from '../../types.js';
import { ProductSuggestions } from '../ProductSuggestions/ProductSuggestions.js';
import styles from './MostSearchedProducts.module.css';

const SUGGESTION_COUNT = 2;

type MostSearchedProductsProps = {
  // Todos os produtos do catálogo, e não o resultado da busca (que está
  // vazio quando a seção aparece).
  products: CatalogProduct[];
  className?: string;
};

// Seção "Mais buscados na semana" abaixo do painel da busca sem resultado
// (Figma "Nenhum Produto Encontrado"), com os cards compactos que abrem o
// produto.
export function MostSearchedProducts({
  products,
  className,
}: MostSearchedProductsProps) {
  const titleId = useId();
  // Dado provisório: ainda não há ranking de buscas, então a seção mostra os
  // primeiros produtos do catálogo (ver placeholders/productRankings.ts).
  const suggestions = getMostSearchedProducts(products, SUGGESTION_COUNT);
  const sectionClassName = className
    ? `${styles.section} ${className}`
    : styles.section;

  return (
    <section aria-labelledby={titleId} className={sectionClassName}>
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          <Flame className={styles.icon} size={18} />
          Mais buscados na semana
        </h2>
        <p className={styles.hint}>Sugestões rápidas</p>
      </div>
      <ProductSuggestions products={suggestions} />
    </section>
  );
}
