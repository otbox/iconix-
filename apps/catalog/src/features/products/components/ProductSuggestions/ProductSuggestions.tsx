import { Link, useLocation } from 'react-router';
import { getProductDetailsPath, ROUTE_PATHS } from '../../../../routePaths.js';
import { formatPriceInCents } from '../../formatPrice.js';
import { createShowcaseReturnState } from '../../showcaseReturn.js';
import type { CatalogProduct } from '../../types.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductSuggestions.module.css';

type ProductSuggestionCardProps = {
  product: CatalogProduct;
};

// Card compacto das sugestões ("Mais buscados na semana" na busca sem
// resultado e as sugestões do produto esgotado): sem carrinho e sem
// favoritar, só abre o produto.
export function ProductSuggestionCard({ product }: ProductSuggestionCardProps) {
  const { pathname, search } = useLocation();
  // Só a vitrine manda o state de volta (ver useBackToShowcase). Aberto a
  // partir de outro produto, o "← Vitrine" do próximo tem que ir para a
  // vitrine, e não voltar para o produto anterior.
  const isOnShowcase = pathname === ROUTE_PATHS.home;

  return (
    <article className={styles.card}>
      <ProductImage
        src={product.imageUrl}
        alt={product.name}
        className={styles.image}
      />
      <p className={styles.category}>{product.category}</p>
      <h3 className={styles.name}>
        {/* Como no card da vitrine: o link fica no nome e o ::after dele
            cobre o card todo. */}
        <Link
          to={getProductDetailsPath(product.id)}
          state={isOnShowcase ? createShowcaseReturnState(search) : undefined}
          className={styles.link}
        >
          {product.name}
        </Link>
      </h3>
      <p className={styles.price}>{formatPriceInCents(product.sellingPrice)}</p>
    </article>
  );
}

type ProductSuggestionsProps = {
  products: CatalogProduct[];
};

// Lista de cards compactos. O título da seção fica com quem usa, porque
// muda de uma tela para a outra.
export function ProductSuggestions({ products }: ProductSuggestionsProps) {
  return (
    <ul className={styles.list}>
      {products.map((product) => (
        <li key={product.id}>
          <ProductSuggestionCard product={product} />
        </li>
      ))}
    </ul>
  );
}
