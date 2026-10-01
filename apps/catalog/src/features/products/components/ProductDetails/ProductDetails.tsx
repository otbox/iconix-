import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../../../routePaths.js';
import { formatPriceInCents } from '../../formatPrice.js';
import type { CatalogProduct } from '../../types.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductDetails.module.css';

type ProductDetailsProps = {
  product: CatalogProduct;
};

export function ProductDetails({ product }: ProductDetailsProps) {
  return (
    <article className={styles.details}>
      {/* O React 19 move este <title> para o <head>: a aba mostra o produto. */}
      <title>{`${product.name} | Loja ES`}</title>

      <Link to={ROUTE_PATHS.home} className={styles.backLink}>
        <ArrowLeft size={20} />
        Vitrine
      </Link>

      <div className={styles.layout}>
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          className={styles.image}
        />

        <div className={styles.info}>
          <p className={styles.category}>{product.category}</p>
          <h1 className={styles.name}>{product.name}</h1>
          <p className={styles.price}>
            {formatPriceInCents(product.sellingPrice)}
          </p>

          {/* A descrição é opcional no cadastro (US-01): sem ela, a seção
              não aparece, em vez de mostrar uma caixa vazia. */}
          {product.description && (
            <section className={styles.description}>
              <h2 className={styles.descriptionTitle}>Descrição</h2>
              <p>{product.description}</p>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductDetailsSkeleton() {
  return (
    <div aria-busy="true" className={styles.layout}>
      <p role="status" className="visually-hidden">
        Carregando produto…
      </p>
      <div className={`${styles.image} ${styles.skeletonBlock}`} />
      <div className={styles.info} aria-hidden="true">
        <div className={`${styles.skeletonLine} ${styles.short}`} />
        <div className={styles.skeletonLine} />
        <div className={`${styles.skeletonLine} ${styles.short}`} />
      </div>
    </div>
  );
}
