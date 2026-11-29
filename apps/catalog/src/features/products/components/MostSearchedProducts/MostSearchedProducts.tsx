import { useId } from 'react';
import { useMostSearchedProducts } from '../../hooks/useMostSearchedProducts.js';
import { ProductSuggestions } from '../ProductSuggestions/ProductSuggestions.js';
import styles from './MostSearchedProducts.module.css';

// Uma linha cheia da grade no computador e duas no celular.
export const MOST_SEARCHED_COUNT = 4;

type MostSearchedProductsProps = {
  className?: string;
};

// Seção "Mais buscados na semana" abaixo do painel da busca sem resultado
// (Figma "Nenhum Produto Encontrado"), com os cards compactos que abrem o
// produto. O ranking vem do backend, já na ordem: enquanto carrega, se a
// leitura falhar ou se vier vazio, a seção não aparece.
export function MostSearchedProducts({ className }: MostSearchedProductsProps) {
  const titleId = useId();
  const products = useMostSearchedProducts(MOST_SEARCHED_COUNT);

  if (!products || products.length === 0) return null;

  const sectionClassName = className
    ? `${styles.section} ${className}`
    : styles.section;

  return (
    <section aria-labelledby={titleId} className={sectionClassName}>
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          Mais buscados na semana
        </h2>
        <p className={styles.hint}>Sugestões rápidas</p>
      </div>
      <ProductSuggestions products={products} />
    </section>
  );
}
