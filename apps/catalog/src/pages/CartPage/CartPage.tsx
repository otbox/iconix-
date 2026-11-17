import { CloudOff, ShoppingBag } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button/Button.js';
import { getButtonClassName } from '../../components/Button/buttonClassName.js';
import { buildCartOrder } from '../../features/cart/cartOrder.js';
import { buildCartSummary } from '../../features/cart/cartSummary.js';
import {
  CartSummaryList,
  CartSummarySkeleton,
} from '../../features/cart/components/CartSummaryList/CartSummaryList.js';
import {
  placeOrder,
  type PlaceOrderResult,
} from '../../features/cart/placeOrder.js';
import { useCart } from '../../features/cart/useCart.js';
import { ShowcaseMessage } from '../../features/products/components/ShowcaseMessage/ShowcaseMessage.js';
import { useCatalogProducts } from '../../features/products/hooks/useCatalogProducts.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import styles from './CartPage.module.css';

// Diz quanto sobrou no carrinho. Além de informar, faz o aviso mudar a cada
// remoção: com o mesmo texto duas vezes seguidas, o leitor de tela não
// anunciaria a segunda (ex.: dois produtos que saíram do catálogo).
function describeRemainingItems(remainingCount: number): string {
  if (remainingCount === 0) return 'O carrinho ficou vazio.';
  return remainingCount === 1
    ? 'Resta 1 item.'
    : `Restam ${remainingCount} itens.`;
}

export function CartPage() {
  const titleId = useId();
  const clearPromptTitleId = useId();
  const outOfStockNoticeId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Posição da linha removida: depois que a lista atualiza, o foco vai para
  // o "Remover" da linha que ficou no lugar dela.
  const removedLineIndexRef = useRef<number | null>(null);
  const openWhatsAppLinkRef = useRef<HTMLAnchorElement>(null);
  const { items, removeItem, changeItemQuantity, clearItems } = useCart();
  // Nome, foto e preço vêm da lista atual do catálogo (o carrinho só guarda
  // id e quantidade), a mesma que a vitrine usa.
  const { state, retry } = useCatalogProducts();
  const [cartAnnouncement, setCartAnnouncement] = useState('');
  const [orderResult, setOrderResult] = useState<PlaceOrderResult | null>(null);
  // "Manter itens" esconde a pergunta "Pedido enviado?" até o próximo "Pedir".
  const [isClearPromptDismissed, setIsClearPromptDismissed] = useState(false);
  // O resumo só existe depois que o catálogo carregou; antes disso não há
  // preço para somar nem pedido para montar.
  const summary =
    state.status === 'success' ? buildCartSummary(items, state.products) : null;
  const order = summary ? buildCartOrder(summary) : null;
  // Item que esgotou depois de entrar no carrinho: o pedido só sai depois que
  // o cliente o remove.
  const hasOutOfStockItems =
    summary?.lines.some((line) => line.status === 'outOfStock') ?? false;
  // Desabilitado enquanto carrega, com erro, com item esgotado ou se todos os
  // itens saíram do catálogo (não sobraria nada para pedir).
  const canPlaceOrder =
    order !== null && order.items.length > 0 && !hasOutOfStockItems;

  // placeOrder abre o WhatsApp numa aba nova; chamada aqui, dentro do
  // clique, o navegador não bloqueia. O carrinho não é esvaziado sozinho: o
  // cliente pode voltar sem ter enviado a mensagem. Em vez disso, a página
  // pergunta "Pedido enviado?" e só limpa se ele confirmar.
  function handlePlaceOrder() {
    if (!order) return;
    setOrderResult(placeOrder(order));
    setIsClearPromptDismissed(false);
  }

  // O carrinho vazio mostra a mensagem de "vazio"; o foco vai para o título,
  // porque o botão clicado some.
  function clearCartAfterOrder() {
    clearItems();
    setOrderResult(null);
    setCartAnnouncement('Carrinho limpo.');
    titleRef.current?.focus();
  }

  // A pergunta some; o foco vai para o "Abrir o WhatsApp", que continua lá.
  function keepItemsAfterOrder() {
    setIsClearPromptDismissed(true);
    openWhatsAppLinkRef.current?.focus();
  }

  // O botão clicado some junto com a linha. Levar o foco para o próximo
  // "Remover" (ou o anterior, se era o último) mantém o cliente no mesmo
  // ponto da lista, sem rolar a página; com o carrinho vazio, o foco vai
  // para o título.
  useEffect(() => {
    const removedLineIndex = removedLineIndexRef.current;
    if (removedLineIndex === null) return;
    removedLineIndexRef.current = null;

    const removeButtons =
      sectionRef.current?.querySelectorAll<HTMLButtonElement>(
        '[data-remove-button]',
      ) ?? [];
    const nextButton =
      removeButtons[Math.min(removedLineIndex, removeButtons.length - 1)];
    (nextButton ?? titleRef.current)?.focus();
  }, [items]);

  function removeFromCart(productId: string, removedDescription: string) {
    removedLineIndexRef.current = items.findIndex(
      (item) => item.productId === productId,
    );
    removeItem(productId);
    // O link "Abrir o WhatsApp" levaria o pedido de antes da remoção; sem ele,
    // o cliente toca em "Pedir" de novo.
    setOrderResult(null);
    setCartAnnouncement(
      `${removedDescription} removido do carrinho. ${describeRemainingItems(items.length - 1)}`,
    );
  }

  // O "−" para em 1 (CartSummaryList); para tirar o produto, o cliente usa o
  // "Remover".
  function changeQuantity(
    productId: string,
    productName: string,
    quantity: number,
  ) {
    changeItemQuantity(productId, quantity);
    // Como na remoção: o link "Abrir o WhatsApp" levaria a quantidade antiga.
    setOrderResult(null);
    setCartAnnouncement(`Quantidade de ${productName}: ${quantity}.`);
  }

  // "Tentar novamente" some junto com a mensagem de erro; o foco vai antes
  // para o título, que continua na tela.
  function retryLoading() {
    titleRef.current?.focus();
    retry();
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

    // Sem resumo depois de carregar: a busca do catálogo falhou.
    if (!summary) {
      return (
        <ShowcaseMessage
          role="alert"
          icon={CloudOff}
          title="Não foi possível carregar o carrinho"
          description="Seus itens continuam salvos. Verifique sua conexão e tente novamente."
        >
          <Button onClick={retryLoading}>Tentar novamente</Button>
        </ShowcaseMessage>
      );
    }

    return (
      <CartSummaryList
        summary={summary}
        onRemoveProduct={(product) => removeFromCart(product.id, product.name)}
        onRemoveUnavailable={(productId) =>
          removeFromCart(productId, 'Produto que saiu do catálogo')
        }
        onChangeQuantity={(product, quantity) =>
          changeQuantity(product.id, product.name, quantity)
        }
      />
    );
  }

  return (
    <section ref={sectionRef} aria-labelledby={titleId} className={styles.page}>
      <title>Carrinho | Loja ES</title>
      {/* tabIndex -1: recebe o foco por código (quando o último item é
          removido e no "Tentar novamente"), sem entrar na ordem do Tab. */}
      <h1 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>
        Carrinho
      </h1>
      <p role="status" className="visually-hidden">
        {cartAnnouncement}
      </p>
      {renderContent()}

      {items.length > 0 && (
        <div className={styles.order}>
          <Button
            disabled={!canPlaceOrder}
            aria-describedby={
              hasOutOfStockItems ? outOfStockNoticeId : undefined
            }
            onClick={handlePlaceOrder}
          >
            Pedir
          </Button>
          {hasOutOfStockItems && (
            <p id={outOfStockNoticeId} className={styles.orderNotice}>
              Há produtos esgotados no carrinho. Remova-os para fazer o pedido.
            </p>
          )}
          <p role="status" className={styles.orderNotice}>
            {orderResult?.notice}
          </p>
          {/* Para o caso de o navegador não abrir o WhatsApp sozinho (aba
              nova bloqueada). Fica fora do role="status" para o leitor de
              tela anunciar só o aviso. */}
          {orderResult && (
            <a
              ref={openWhatsAppLinkRef}
              href={orderResult.whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={getButtonClassName('outline')}
            >
              Abrir o WhatsApp
            </a>
          )}
          {orderResult && !isClearPromptDismissed && (
            <div
              role="group"
              aria-labelledby={clearPromptTitleId}
              className={styles.clearPrompt}
            >
              <p id={clearPromptTitleId} className={styles.clearPromptTitle}>
                Pedido enviado?
              </p>
              <p className={styles.clearPromptText}>
                Se você já enviou a mensagem no WhatsApp, pode limpar o
                carrinho. Se ainda não enviou, mantenha os itens.
              </p>
              <div className={styles.clearPromptActions}>
                <Button variant="secondary" onClick={clearCartAfterOrder}>
                  Limpar carrinho
                </Button>
                <Button variant="outline" onClick={keepItemsAfterOrder}>
                  Manter itens
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
