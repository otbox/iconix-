import { useId } from 'react';
import type { CatalogProduct } from '../../types.js';
import { ProductSuggestions } from '../ProductSuggestions/ProductSuggestions.js';
import styles from './SeeAlsoProducts.module.css';

// Uma linha cheia da grade no computador e duas no celular.
const SUGGESTION_COUNT = 4;

type SeeAlsoProductsProps = {
  // Todos os produtos do catálogo, e não o resultado da busca (que está
  // vazio quando a seção aparece).
  products: CatalogProduct[];
  className?: string;
};

// Seção "Confira também" abaixo do painel da busca sem resultado (Figma
// "Nenhum Produto Encontrado", onde ela se chama "Mais buscados na semana"),
// com os cards compactos que abrem o produto. Mostra os primeiros produtos
// do catálogo, na ordem em que o backend os manda: não há ranking de buscas.
export function SeeAlsoProducts({ products, className }: SeeAlsoProductsProps) {
  const titleId = useId();
  const suggestions = products.slice(0, SUGGESTION_COUNT);
  const sectionClassName = className
    ? `${styles.section} ${className}`
    : styles.section;

  return (
    <section aria-labelledby={titleId} className={sectionClassName}>
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          Confira também
        </h2>
        <p className={styles.hint}>Sugestões rápidas</p>
      </div>
      <ProductSuggestions products={suggestions} />
    </section>
  );
}
