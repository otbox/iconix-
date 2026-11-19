import { MapPin, Zap } from 'lucide-react';
import { ShareButton } from '../../../../components/ShareButton/ShareButton.js';
import { getProductDetailsPath } from '../../../../routePaths.js';
import { formatPriceInCents } from '../../formatPrice.js';
import {
  getProductExtras,
  type ProductExtras,
} from '../../placeholders/productExtras.js';
import { describeCategory } from '../../describeCategory.js';
import { getProductPromotion, type ProductPromotion } from '../../promotion.js';
import type { CatalogProduct } from '../../types.js';
import { BackToShowcaseLink } from '../BackToShowcaseLink/BackToShowcaseLink.js';
import { AddToCartButton } from './AddToCartButton.js';
import { DeliveryStrip } from './DeliveryStrip.js';
import styles from './ProductDetails.module.css';
import { ProductGallery } from './ProductGallery.js';
import { ProductHighlights } from './ProductHighlights.js';
import { ProductInquiryCard } from './ProductInquiryCard.js';
import { StoreBenefitTiles, WarrantyCard } from './StoreBenefits.js';

type ProductDetailsProps = {
  product: CatalogProduct;
};

// Página do produto com as duas telas do Figma: "Detalhe do Produto: Relógio
// Simples" (produto normal) e "Detalhe: Caixinha de Som BT (Promoção)". O
// preço "de" escolhe a tela; as duas são montadas com os mesmos blocos.
export function ProductDetails({ product }: ProductDetailsProps) {
  // Também é o título compartilhado, igual ao que a barra do celular usa.
  const pageTitle = `${product.name} | Loja ES`;
  // Dado provisório: o estoque vem de placeholders/ até o backend mandar a
  // quantidade. A promoção, a coleção, as características e as fotos já são
  // do produto.
  const extras = getProductExtras(product);
  const promotion = getProductPromotion(product);
  const isOnSale = promotion !== null;

  return (
    <article className={styles.details}>
      {/* O React 19 move este <title> para o <head>: a aba mostra o produto. */}
      <title>{pageTitle}</title>

      <DeliveryStrip variant={isOnSale ? 'band' : 'pill'} />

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

      {/* A key zera a foto escolhida na galeria ao trocar de produto. */}
      {promotion ? (
        <OnSaleProductLayout
          key={product.id}
          product={product}
          extras={extras}
          promotion={promotion}
        />
      ) : (
        <RegularProductLayout
          key={product.id}
          product={product}
          extras={extras}
        />
      )}
    </article>
  );
}

type ProductLayoutProps = {
  product: CatalogProduct;
  extras: ProductExtras;
};

// Tela do Relógio Simples: um card com a foto, as informações e os cards de
// garantia e retirada, o card "Falar sobre este produto" e o rodapé de
// atendimento fora deles.
function RegularProductLayout({ product, extras }: ProductLayoutProps) {
  return (
    <>
      <div className={`${styles.card} ${styles.regularCard}`}>
        <ProductGallery
          productName={product.name}
          images={getGalleryImages(product)}
        >
          {/* Sem estoque, o selo não aparece (a tela do produto esgotado
              é a da #129). */}
          {extras.stockStatus !== 'out_of_stock' && (
            <span className={styles.stockTag}>
              <span className={styles.stockDot} />
              Em Estoque
            </span>
          )}
        </ProductGallery>

        <div className={styles.info}>
          <div className={styles.summary}>
            <ProductHeading product={product} />

            {/* Só o preço real do produto: o parcelamento do Figma ("em até
                2× de R$ 32,50") não tem regra no backend e saiu (#279). */}
            <p className={styles.price}>
              {formatPriceInCents(product.pixPrice)}
            </p>
            {/* Preço do cartão sempre visível, com menos destaque que o
                Pix/dinheiro. */}
            <p className={styles.cardPrice}>
              {formatPriceInCents(product.basePrice)} no cartão
            </p>
          </div>

          <CartAction product={product} extras={extras} />

          {/* A descrição é opcional no cadastro (US-01): sem ela, a caixa
              não aparece. */}
          {product.description && (
            <p className={`${styles.description} ${styles.descriptionBox}`}>
              {product.description}
            </p>
          )}

          {/* Sem características cadastradas, o bloco não aparece. */}
          {product.highlights.length > 0 && (
            <ProductHighlights highlights={product.highlights} />
          )}

          <StoreBenefitTiles />
        </div>
      </div>

      {/* No computador, fica embaixo da coluna das informações. */}
      <ProductInquiryCard
        product={getInquiryProduct(product)}
        variant="regular"
        className={`${styles.card} ${styles.regularInquiryCard}`}
      />

      <p className={styles.serviceNote}>
        <MapPin size={16} className={styles.serviceNoteIcon} />
        Atendimento humanizado • Ateliê Loja ES
      </p>
    </>
  );
}

type OnSaleProductLayoutProps = ProductLayoutProps & {
  /** A promoção vigente: preço "de", economia e fim. */
  promotion: ProductPromotion;
};

// Tela da Caixinha de Som BT: um card para as fotos, outro para as
// informações, o de atendimento e, no fim, o card pequeno da garantia. No
// computador, as fotos ficam numa coluna e o resto na outra.
function OnSaleProductLayout({
  product,
  extras,
  promotion,
}: OnSaleProductLayoutProps) {
  return (
    <div className={styles.onSaleLayout}>
      <div className={styles.card}>
        <ProductGallery
          productName={product.name}
          images={getGalleryImages(product)}
        >
          <span className={styles.offerTag}>
            <Zap size={14} />
            Oferta Ativa
          </span>
        </ProductGallery>
      </div>

      <div className={styles.onSaleColumn}>
        <div className={`${styles.card} ${styles.info} ${styles.onSaleInfo}`}>
          <div className={styles.summary}>
            <ProductHeading product={product} />

            <div className={styles.onSalePrice}>
              {/* Nem todo leitor de tela avisa que um texto está riscado: o
                "de ... por ..." escondido faz ele ler os dois preços certo. */}
              <p className={styles.priceRow}>
                <span className={styles.saleTag}>Promoção</span>
                <span className="visually-hidden"> de </span>
                <s className={styles.originalPrice}>
                  {formatPriceInCents(promotion.originalPixPriceInCents)}
                </s>
                <span className="visually-hidden"> por </span>
                <span className={styles.price}>
                  {formatPriceInCents(product.pixPrice)}
                </span>
              </p>
              {/* Sem as formas de pagamento do Figma ("Pagamento via Pix ou
                  Cartão na entrega"), que o backend não informa (#279). */}
              <p className={styles.savings}>
                Economia de {formatPriceInCents(promotion.savingsInCents)} •
                Válido até {promotion.validUntil}
              </p>
              {/* Preço do cartão sempre visível, com menos destaque que o
                  Pix/dinheiro. */}
              <p className={styles.cardPrice}>
                {formatPriceInCents(product.basePrice)} no cartão
              </p>
            </div>
          </div>

          <CartAction product={product} extras={extras} />

          {product.description && (
            <p className={styles.description}>{product.description}</p>
          )}

          {/* Sem características cadastradas, o bloco não aparece. */}
          {product.highlights.length > 0 && (
            <ProductHighlights highlights={product.highlights} />
          )}
        </div>

        <ProductInquiryCard
          product={getInquiryProduct(product)}
          variant="onSale"
          className={styles.card}
        />

        <WarrantyCard />
      </div>
    </div>
  );
}

// Produto esgotado não vai para o carrinho. Hoje a ProductDetailsPage já
// mostra outra tela para ele (OutOfStockDetails); a checagem fica aqui
// também para o botão nunca aparecer num produto sem estoque.
function CartAction({ product, extras }: ProductLayoutProps) {
  if (extras.stockStatus === 'out_of_stock') return null;
  return <AddToCartButton product={product} />;
}

// Fotos da galeria, a principal primeiro. Sem a lista (resposta antiga do
// backend), fica só a principal, se houver.
function getGalleryImages(product: CatalogProduct): string[] {
  if (product.images?.length) return product.images;
  return product.imageUrl ? [product.imageUrl] : [];
}

// Nome e referência (o código do produto) para a mensagem do WhatsApp e o
// botão de copiar.
function getInquiryProduct(product: CatalogProduct) {
  return { name: product.name, referenceCode: product.code };
}

// Categoria (e coleção) com a referência à direita, e o nome embaixo.
function ProductHeading({ product }: { product: CatalogProduct }) {
  return (
    <div className={styles.heading}>
      <div className={styles.overline}>
        <p className={styles.category}>{describeCategory(product)}</p>
        <p className={styles.reference}>Ref: #{product.code}</p>
      </div>
      <h1 className={styles.name}>{product.name}</h1>
    </div>
  );
}

// Mesma estrutura da tela do produto normal (com o link de voltar, que não
// depende dos dados), para o conteúdo não pular quando o produto aparece.
export function ProductDetailsSkeleton() {
  return (
    <div className={styles.details}>
      <p role="status" className="visually-hidden">
        Carregando produto…
      </p>
      <div
        className={`${styles.skeletonStrip} ${styles.skeletonBlock}`}
        aria-hidden="true"
      />
      <div className={styles.topRow}>
        <BackToShowcaseLink />
      </div>
      <div
        className={`${styles.card} ${styles.regularCard}`}
        aria-hidden="true"
      >
        <div className={`${styles.skeletonPhoto} ${styles.skeletonBlock}`} />
        <div className={styles.info}>
          <div className={`${styles.skeletonLine} ${styles.short}`} />
          <div className={`${styles.skeletonLine} ${styles.tall}`} />
          <div
            className={`${styles.skeletonLine} ${styles.tall} ${styles.short}`}
          />
          <div className={`${styles.skeletonBlock} ${styles.skeletonText}`} />
        </div>
      </div>
    </div>
  );
}
