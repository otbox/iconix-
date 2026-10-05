import { Archive, ArrowLeft, TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import { ShareButton } from '../../../../components/ShareButton/ShareButton.js';
import { getProductDetailsPath } from '../../../../routePaths.js';
import { STORE_INFO } from '../../../store/storeInfo.js';
import { formatPriceInCents } from '../../formatPrice.js';
import { useBackToShowcase } from '../../hooks/useBackToShowcase.js';
import { getShowcaseCategoryPath } from '../../hooks/useCatalogFilters.js';
import { getProductExtras } from '../../placeholders/productExtras.js';
import type { CatalogProduct } from '../../types.js';
import { BackToShowcaseLink } from '../BackToShowcaseLink/BackToShowcaseLink.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import { ProductSuggestions } from '../ProductSuggestions/ProductSuggestions.js';
import { RestockAlert } from '../RestockAlert/RestockAlert.js';
import { getAvailableSuggestions } from './availableSuggestions.js';
import styles from './OutOfStockDetails.module.css';

type OutOfStockDetailsProps = {
  product: CatalogProduct;
  /** Lista atual do catálogo, de onde saem as sugestões. */
  catalogProducts: CatalogProduct[];
};

// Página do produto esgotado (Figma "Produto Indisponível: Casaco de Lã"):
// foto em cinza, preço só de referência, aviso de reposição e sugestões. Não
// tem descrição nem o "Falar sobre este produto" da página normal.
export function OutOfStockDetails({
  product,
  catalogProducts,
}: OutOfStockDetailsProps) {
  const suggestionsTitleId = useId();
  const backToShowcase = useBackToShowcase();
  // Também é o título compartilhado, igual ao da página normal.
  const pageTitle = `${product.name} | Loja ES`;
  // Dado provisório: código e coleção vêm de placeholders/ até o backend
  // mandar o code e o collection.
  const { referenceCode, collection } = getProductExtras(product);
  const suggestions = getAvailableSuggestions(product, catalogProducts);

  return (
    <article className={styles.details}>
      {/* O React 19 move este <title> para o <head>: a aba mostra o produto. */}
      <title>{pageTitle}</title>

      {/* Faixa cinza colada no header, de ponta a ponta (classe global
          full-bleed). */}
      <div className={`full-bleed ${styles.stockBar}`}>
        <p className={styles.stockLocation}>
          <span className={styles.stockDot} />
          {/* Dado provisório: o local do estoque vem de storeInfo.ts. */}
          Loja ES • {STORE_INFO.stockLocation}
        </p>
        <p>Status: Esgotado</p>
      </div>

      {/* No celular o "← Vitrine" e o compartilhar ficam na barra de detalhe
          do header; esta linha só aparece no computador. */}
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
        <div className={styles.media}>
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            className={styles.image}
          />
          <span className={styles.categoryTag}>{product.category}</span>
          <p className={styles.outOfStockTag}>
            <Archive size={16} className={styles.outOfStockIcon} />
            Item Fora de Estoque
          </p>
        </div>

        <div className={styles.info}>
          <div className={styles.meta}>
            {/* Sem coleção cadastrada, a linha mostra a categoria. */}
            <p className={styles.collection}>
              {collection ?? product.category}
            </p>
            <p>Cód: #{referenceCode}</p>
          </div>
          <h1 className={styles.name}>{product.name}</h1>
          {/* O "(Valor de referência)" explica o preço riscado também para o
              leitor de tela, que nem sempre avisa que o texto está riscado. */}
          <p className={styles.price}>
            <s className={styles.referencePrice}>
              {formatPriceInCents(product.sellingPrice)}
            </s>
            <span className={styles.referenceNote}>(Valor de referência)</span>
          </p>

          <div className={styles.unavailableNotice}>
            <span className={styles.noticeIcon}>
              <TriangleAlert size={16} />
            </span>
            <div>
              <p className={styles.noticeTitle}>
                Produto indisponível no momento
              </p>
              <p className={styles.noticeText}>
                Sem previsão imediata de reposição no estoque local da Loja ES.
              </p>
            </div>
          </div>

          {/* O mesmo voltar do "← Vitrine": devolve os filtros e a rolagem
              de onde o cliente veio. */}
          <Link {...backToShowcase} className={styles.backButton}>
            <ArrowLeft size={20} className={styles.backIcon} />
            Voltar para a vitrine
          </Link>

          <RestockAlert
            productName={product.name}
            referenceCode={referenceCode}
            className={styles.restockAlert}
          />
        </div>
      </div>

      {/* Sem outro produto da categoria para comprar, a seção não aparece,
          em vez de mostrar um título sem cards. */}
      {suggestions.length > 0 && (
        <section
          aria-labelledby={suggestionsTitleId}
          className={styles.suggestions}
        >
          <div className={styles.suggestionsHeader}>
            <h2 id={suggestionsTitleId} className={styles.suggestionsTitle}>
              Sugestões disponíveis
            </h2>
            <Link
              to={getShowcaseCategoryPath(product.category)}
              className={styles.seeAll}
            >
              {/* O espaço fica fora do trecho escondido: dentro dele, alguns
                  leitores de tela o descartam e juntam as palavras. */}
              Ver todas{' '}
              <span className="visually-hidden">em {product.category}</span>
            </Link>
          </div>
          <ProductSuggestions products={suggestions} showStock />
        </section>
      )}
    </article>
  );
}
