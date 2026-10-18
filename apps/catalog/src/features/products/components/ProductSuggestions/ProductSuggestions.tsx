import { Link, useLocation } from 'react-router';
import { getProductDetailsPath, ROUTE_PATHS } from '../../../../routePaths.js';
import { formatPriceInCents } from '../../formatPrice.js';
import { getProductExtras } from '../../placeholders/productExtras.js';
import { createShowcaseReturnState } from '../../showcaseReturn.js';
import type { CatalogProduct } from '../../types.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductSuggestions.module.css';

// Selo sobre a foto nas sugestões do produto esgotado ("Em estoque",
// "Últimas 2 un."). Dado provisório: o estoque vem de placeholders/ até o
// backend mandar o stockStatus ou o stockQuantity.
function getStockLabel(product: CatalogProduct): string {
  const { stockStatus, stockQuantity } = getProductExtras(product);
  if (stockStatus === 'out_of_stock') return 'Esgotado';
  if (stockStatus === 'in_stock') return 'Em estoque';
  if (stockQuantity === 1) return 'Última unidade';
  return stockQuantity ? `Últimas ${stockQuantity} un.` : 'Últimas unidades';
}

type ProductSuggestionCardProps = {
  product: CatalogProduct;
  /**
   * Mostra o selo de estoque sobre a foto, no lugar da categoria (sugestões
   * do produto esgotado, que já são todas da mesma categoria).
   */
  showStock?: boolean;
  /**
   * Mostra a categoria acima do nome. Os carrosséis de Categorias a escondem:
   * o título da seção já diz qual é.
   */
  showCategory?: boolean;
};

// Card compacto das sugestões ("Mais buscados na semana" na busca sem
// resultado, as sugestões do produto esgotado e os carrosséis da página
// Categorias): sem carrinho e sem favoritar, só abre o produto.
export function ProductSuggestionCard({
  product,
  showStock = false,
  showCategory = !showStock,
}: ProductSuggestionCardProps) {
  const { pathname, search } = useLocation();
  // Só a vitrine manda o state de volta (ver useBackToShowcase). Aberto a
  // partir de outro produto, o "← Vitrine" do próximo tem que ir para a
  // vitrine, e não voltar para o produto anterior.
  const isOnShowcase = pathname === ROUTE_PATHS.home;

  return (
    <article
      className={showStock ? `${styles.card} ${styles.withStock}` : styles.card}
    >
      <div className={styles.media}>
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          className={styles.image}
        />
        {showStock && (
          <span className={styles.stockTag}>{getStockLabel(product)}</span>
        )}
      </div>
      {showCategory && <p className={styles.category}>{product.category}</p>}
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
      <p className={styles.price}>{formatPriceInCents(product.cashPrice)}</p>
    </article>
  );
}

type ProductSuggestionsProps = {
  products: CatalogProduct[];
  showStock?: boolean;
};

// Lista de cards compactos. O título da seção fica com quem usa, porque
// muda de uma tela para a outra.
export function ProductSuggestions({
  products,
  showStock,
}: ProductSuggestionsProps) {
  return (
    <ul className={styles.list}>
      {products.map((product) => (
        <li key={product.id}>
          <ProductSuggestionCard product={product} showStock={showStock} />
        </li>
      ))}
    </ul>
  );
}
