import { ShareButton } from '../../../../components/ShareButton/ShareButton.js';
import { getProductDetailsPath } from '../../../../routePaths.js';
import { formatPriceInCents } from '../../formatPrice.js';
import type { CatalogProduct } from '../../types.js';
import { BackToShowcaseLink } from '../BackToShowcaseLink/BackToShowcaseLink.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductDetails.module.css';

type ProductDetailsProps = {
  product: CatalogProduct;
};

export function ProductDetails({ product }: ProductDetailsProps) {
  // Também é o título compartilhado, igual ao que a barra do celular usa.
  const pageTitle = `${product.name} | Loja ES`;

  return (
    <article className={styles.details}>
      {/* O React 19 move este <title> para o <head>: a aba mostra o produto. */}
      <title>{pageTitle}</title>

      <div className={styles.topRow}>
        <BackToShowcaseLink />
        <ShareButton
          label="Compartilhar produto"
          getShareData={() => ({
            title: pageTitle,
            url: `${window.location.origin}${getProductDetailsPath(product.id)}`,
          })}
        />
      </div>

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
              <p className={styles.descriptionText}>{product.description}</p>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}

// Mesma estrutura da página carregada (com o link de voltar, que não depende
// dos dados), para o conteúdo não pular quando o produto aparece.
export function ProductDetailsSkeleton() {
  return (
    <div className={styles.details}>
      <p role="status" className="visually-hidden">
        Carregando produto…
      </p>
      <div className={styles.topRow}>
        <BackToShowcaseLink />
      </div>
      <div className={styles.layout} aria-hidden="true">
        <div className={`${styles.image} ${styles.skeletonBlock}`} />
        <div className={styles.info}>
          <div className={`${styles.skeletonLine} ${styles.short}`} />
          <div className={styles.skeletonLine} />
          <div className={`${styles.skeletonLine} ${styles.short}`} />
        </div>
      </div>
    </div>
  );
}
