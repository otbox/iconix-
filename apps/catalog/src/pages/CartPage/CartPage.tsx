import { CloudOff, ShoppingBag } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button/Button.js';
import { getButtonClassName } from '../../components/Button/buttonClassName.js';
import { buildCartSummary } from '../../features/cart/cartSummary.js';
import {
  CartSummaryList,
  CartSummarySkeleton,
} from '../../features/cart/components/CartSummaryList/CartSummaryList.js';
import { useCart } from '../../features/cart/useCart.js';
import { ShowcaseMessage } from '../../features/products/components/ShowcaseMessage/ShowcaseMessage.js';
import { useCatalogProducts } from '../../features/products/hooks/useCatalogProducts.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import styles from './CartPage.module.css';

export function CartPage() {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { items, removeItem } = useCart();
  // Nome, foto e preço vêm da lista atual do catálogo (o carrinho só guarda
  // id e quantidade), a mesma que a vitrine usa.
  const { state, retry } = useCatalogProducts();
  const [removalAnnouncement, setRemovalAnnouncement] = useState('');

  // O botão clicado some junto com a linha; o foco vai para o título, para
  // não se perder no topo da página.
  function removeFromCart(productId: string, announcement: string) {
    removeItem(productId);
    setRemovalAnnouncement(announcement);
    titleRef.current?.focus();
  }

  function renderContent() {
    // Com o carrinho vazio não é preciso esperar o catálogo carregar.
    if (items.length === 0) {
      return (
        <ShowcaseMessage
          icon={ShoppingBag}
          title="Seu carrinho está vazio"
          description="Toque no carrinho dos produtos da vitrine para adicioná-los aqui."
        >
          <Link to={ROUTE_PATHS.home} className={getButtonClassName('primary')}>
            Voltar para a vitrine
          </Link>
        </ShowcaseMessage>
      );
    }

    if (state.status === 'loading') {
      return <CartSummarySkeleton itemCount={items.length} />;
    }

    if (state.status === 'error') {
      return (
        <ShowcaseMessage
          role="alert"
          icon={CloudOff}
          title="Não foi possível carregar o carrinho"
          description="Seus itens continuam salvos. Verifique sua conexão e tente novamente."
        >
          <Button onClick={retry}>Tentar novamente</Button>
        </ShowcaseMessage>
      );
    }

    return (
      <CartSummaryList
        summary={buildCartSummary(items, state.products)}
        onRemoveProduct={(product) =>
          removeFromCart(product.id, `${product.name} removido do carrinho`)
        }
        onRemoveUnavailable={(productId) =>
          removeFromCart(
            productId,
            'Produto que saiu do catálogo removido do carrinho',
          )
        }
      />
    );
  }

  return (
    <section aria-labelledby={titleId} className={styles.page}>
      <title>Carrinho | Loja ES</title>
      {/* tabIndex -1: recebe o foco por código (depois de remover um item),
          sem entrar na ordem do Tab. */}
      <h1 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>
        Carrinho
      </h1>
      <p role="status" className="visually-hidden">
        {removalAnnouncement}
      </p>
      {renderContent()}
    </section>
  );
}
