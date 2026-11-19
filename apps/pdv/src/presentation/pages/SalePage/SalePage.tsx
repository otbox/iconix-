import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type MouseEvent,
  type Ref,
} from 'react';
import { shareReceiptOnWhatsApp } from '../../../application/sale/shareReceipt.js';
import { useCart } from '../../../application/sale/useCart.js';
import { useProducts } from '../../../application/sale/useProducts.js';
import { useRegisterSale } from '../../../application/sale/useRegisterSale.js';
import { formatPriceInCents } from '../../../domain/money/money.js';
import {
  describeBagCount,
  describeLineCount,
} from '../../../domain/sale/cart.js';
import {
  acceptsReceivedAmount,
  priceLinesFor,
} from '../../../domain/sale/payment.js';
import type { PdvProduct } from '../../../domain/sale/product.types.js';
import type { RegisteredSale } from '../../../domain/sale/sale.types.js';
import {
  describeStockCheck,
  type StockCheck,
} from '../../../domain/sale/stockRule.js';
import type { Operator } from '../../../domain/terminal/operator.types.js';
import type { TerminalSession } from '../../../domain/terminal/terminalSession.types.js';
import { Button } from '../../components/Button/Button.js';
import { IconArrowRight } from '../../components/icons.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner.js';
import type { ShortcutKey } from '../../navigation.js';
import { PaymentDialog, type PaymentConfirmation } from './PaymentDialog.js';
import { ProductSearch, type ProductSearchHandle } from './ProductSearch.js';
import { CartLines } from './SaleLines.js';
import { SaleSuccess } from './SaleSuccess.js';
import styles from './SalePage.module.css';

export type SalePageHandle = {
  /**
   * Executa o atalho conforme a etapa da venda. Devolve true quando a tecla
   * foi usada, para a moldura impedir a ação padrão da janela.
   */
  handleShortcut: (key: ShortcutKey, event?: KeyboardEvent) => boolean;
  /** Foco no começo da etapa (a busca, na sacola), quando o caixa volta a aparecer. */
  focusStage: () => void;
};

type SalePageProps = {
  ref?: Ref<SalePageHandle>;
  /** Escondida (não desmontada) quando o menu mostra outra página: a sacola não se perde. */
  hidden: boolean;
  /** Outra janela (a lista de operadores) por cima: o caixa não reage. */
  blocked?: boolean;
  session: TerminalSession;
  /** Quem vende. Sem operador, o F4 não abre o pagamento. */
  operator: Operator | null;
  /** F4 sem operador: pede a identificação (abre a lista de operadores). */
  onOperatorRequired: () => void;
  onSaleRegistered: () => void;
};

type Stage =
  | { kind: 'cart' }
  | { kind: 'payment' }
  | { kind: 'success'; sale: RegisteredSale };

/** id muda a cada aviso, mesmo com o texto repetido (ver showNotice). */
type Notice = { text: string; id: number };

// No Enter da tela de sucesso, botões e campos fazem a própria ação.
function isInteractiveTarget(target: EventTarget | null | undefined) {
  return (
    target instanceof Element &&
    target.closest('button, a, input, textarea, select, [role="option"]') !==
      null
  );
}

export function SalePage({
  ref,
  hidden,
  blocked = false,
  session,
  operator,
  onOperatorRequired,
  onSaleRegistered,
}: SalePageProps) {
  const {
    products,
    loading: productsLoading,
    reload: reloadProducts,
  } = useProducts();
  const cart = useCart();
  const { register, saving, error: saveError, clearError } = useRegisterSale();
  const [stage, setStage] = useState<Stage>({ kind: 'cart' });
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeCount = useRef(0);

  const searchRef = useRef<HTMLInputElement>(null);
  const searchHandleRef = useRef<ProductSearchHandle>(null);
  // Código lido na venda registrada: entra na busca da venda nova.
  const pendingCode = useRef<string | null>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const receiptRef = useRef<HTMLElement>(null);
  // Para onde o foco vai quando a sacola volta para a tela: a busca (venda
  // nova) ou o botão que abriu o pagamento.
  const pendingFocus = useRef<'search' | HTMLElement | null>('search');

  /**
   * Cada aviso entra como um nó novo na área role="status": o leitor de tela
   * anuncia de novo mesmo quando o texto se repete (a segunda leitura
   * bloqueada do mesmo item, por exemplo). Com o mesmo texto, o React não
   * mexeria no DOM e o operador ficaria sem saber que a leitura foi recusada.
   */
  function showNotice(text: string | null) {
    noticeCount.current += 1;
    setNotice(text === null ? null : { text, id: noticeCount.current });
  }

  function focusSearch() {
    searchRef.current?.focus();
    searchRef.current?.select();
  }

  function focusStage() {
    if (stage.kind === 'cart') focusSearch();
    if (stage.kind === 'success') successHeadingRef.current?.focus();
  }

  // O leitor de código de barras "digita" o EAN e aperta Enter onde estiver
  // o foco. Depois de um clique de mouse (detail > 0) na sacola ou nas ações,
  // o foco volta para a busca; senão o Enter da próxima leitura apertaria de
  // novo o botão clicado. Pelo teclado (detail 0), o foco fica onde estava.
  function handleSaleAreaClick(event: MouseEvent) {
    if (event.detail === 0 || event.target === searchRef.current) return;
    focusSearch();
  }

  /**
   * Mostra o que a regra de estoque decidiu. Bloqueado, o item não entrou e o
   * foco volta para a busca: a próxima leitura do leitor já funciona.
   */
  function showStockCheck(productName: string, check: StockCheck) {
    showNotice(describeStockCheck(productName, check));
    if (check.outcome === 'block') focusSearch();
  }

  // Sem a linha, o botão com foco some: o foco volta para a busca.
  function changeQuantity(productId: string, quantity: number) {
    const line = cart.lines.find((item) => item.product.id === productId);
    const check = cart.changeQuantity(productId, quantity);
    if (line && check) showStockCheck(line.product.name, check);
    if (quantity <= 0) focusSearch();
  }

  function removeLine(productId: string) {
    cart.removeLine(productId);
    focusSearch();
  }

  useEffect(() => {
    if (stage.kind === 'success') {
      successHeadingRef.current?.focus();
      return;
    }
    if (stage.kind !== 'cart' || !pendingFocus.current) return;
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (target === 'search') {
      searchRef.current?.focus();
    } else {
      target.focus();
    }
    const code = pendingCode.current;
    pendingCode.current = null;
    if (code) searchHandleRef.current?.readCode(code);
  }, [stage]);

  // O leitor digita onde estiver o foco. Fora da busca (o botão "Reenviar
  // pendentes", a venda registrada), o Enter dele apertaria o botão em foco
  // ou só abriria a venda nova, e o código se perderia: a leitura vai para
  // a busca. Na busca, quem trata a leitura é ela; no pagamento, o diálogo.
  useBarcodeScanner({
    enabled: !hidden && !blocked && stage.kind !== 'payment',
    onScan: (code, event) => {
      if (event.target === searchRef.current) return false;
      if (stage.kind === 'success') {
        pendingCode.current = code;
        startNewSale();
      } else {
        focusSearch();
        searchHandleRef.current?.readCode(code);
      }
      return true;
    },
  });

  function addProduct(product: PdvProduct) {
    showStockCheck(product.name, cart.addProduct(product));
  }

  function cancelItem(): boolean {
    const removed = cart.cancelSelectedOrLast();
    if (!removed) return false;
    showNotice(`Item cancelado: ${removed.product.name}`);
    return true;
  }

  /** returnFocusTo: para onde o foco volta quando o pagamento fecha. */
  function openPayment(returnFocusTo: HTMLElement | 'search') {
    if (cart.lines.length === 0) {
      showNotice('A sacola está vazia: passe um item antes de finalizar.');
      focusSearch();
      return;
    }
    if (!operator) {
      showNotice('Identifique o operador (F10) antes de finalizar a venda.');
      onOperatorRequired();
      return;
    }
    pendingFocus.current = returnFocusTo;
    clearError();
    setNotice(null);
    setStage({ kind: 'payment' });
  }

  function closePayment() {
    if (saving) return;
    setStage({ kind: 'cart' });
  }

  async function confirmPayment({
    paymentMethod,
    subtotalInCents,
    discountInCents,
    receivedInCents,
    result,
  }: PaymentConfirmation) {
    if (!operator) return;
    const cash = acceptsReceivedAmount(paymentMethod);
    const sale = await register({
      // Cada linha com o preço que a forma cobra.
      lines: priceLinesFor(cart.lines, paymentMethod),
      subtotalInCents,
      discountInCents,
      totalInCents: result.totalInCents,
      paymentMethod,
      receivedInCents: cash ? receivedInCents : null,
      changeInCents: cash ? result.changeInCents : null,
      operatorId: operator.id,
      operatorName: operator.name,
    });
    if (!sale) return;
    cart.clear();
    setStage({ kind: 'success', sale });
    // A próxima venda já mostra o estoque sem as unidades desta.
    void reloadProducts();
    onSaleRegistered();
  }

  function startNewSale() {
    pendingFocus.current = 'search';
    setNotice(null);
    setStage({ kind: 'cart' });
  }

  function printReceipt() {
    window.print();
  }

  function showReceipt() {
    receiptRef.current?.focus();
  }

  function handleShortcut(key: ShortcutKey, event?: KeyboardEvent): boolean {
    switch (stage.kind) {
      case 'cart':
        if (key === 'F2') {
          focusSearch();
          return true;
        }
        if (key === 'F4') {
          // F4 do teclado volta para onde estava; o do topo, para a busca.
          const active = document.activeElement;
          openPayment(
            event && active instanceof HTMLElement && active !== document.body
              ? active
              : 'search',
          );
          return true;
        }
        if (key === 'Escape') return cancelItem();
        return false;
      case 'payment':
        if (key === 'Escape') {
          closePayment();
          return true;
        }
        // As teclas F (e o F10 do operador) não fazem nada com o pagamento
        // aberto.
        return key !== 'Enter';
      case 'success':
        if (key === 'F2') {
          startNewSale();
          return true;
        }
        if (key === 'Enter') {
          if (event?.repeat || isInteractiveTarget(event?.target)) return false;
          startNewSale();
          return true;
        }
        if (key === 'F8') {
          printReceipt();
          return true;
        }
        if (key === 'Escape') {
          showReceipt();
          return true;
        }
        return key === 'F4';
    }
  }

  useImperativeHandle(ref, () => ({ handleShortcut, focusStage }));

  if (stage.kind === 'success') {
    const { sale } = stage;
    return (
      <div className={styles.page} hidden={hidden}>
        <SaleSuccess
          sale={sale}
          session={session}
          headingRef={successHeadingRef}
          receiptRef={receiptRef}
          onPrint={printReceipt}
          onShare={() => void shareReceiptOnWhatsApp(sale, session.storeBrand)}
          onShowReceipt={showReceipt}
          onNewSale={startNewSale}
        />
      </div>
    );
  }

  const empty = cart.lines.length === 0;
  const paymentOpen = stage.kind === 'payment';

  return (
    <div className={styles.page} hidden={hidden}>
      <div
        className={styles.saleArea}
        inert={paymentOpen || blocked}
        onClick={handleSaleAreaClick}
      >
        <section className={styles.card} aria-labelledby="sale-title">
          <header className={styles.cardHeader}>
            <h1 id="sale-title" className={styles.title}>
              Venda em andamento
            </h1>
            <p className={styles.subtitle}>Leitor de código de barras pronto</p>
          </header>

          <ProductSearch
            products={products}
            loading={productsLoading}
            onReloadProducts={reloadProducts}
            onAddProduct={addProduct}
            inputRef={searchRef}
            handleRef={searchHandleRef}
          />

          <p className={styles.notice} role="status">
            {notice && <span key={notice.id}>{notice.text}</span>}
          </p>

          <section className={styles.items} aria-labelledby="cart-title">
            <header className={styles.itemsHeader}>
              <h2 id="cart-title" className={styles.itemsTitle}>
                Itens registrados
              </h2>
              <span className={styles.count}>
                {describeBagCount(cart.summary)}
              </span>
            </header>
            {empty ? (
              <p className={styles.empty}>
                Nenhum item na sacola. Busque pelo nome ou pelo código (F2), ou
                passe o produto no leitor.
              </p>
            ) : (
              <CartLines
                lines={cart.lines}
                selectedProductId={cart.selectedProductId}
                onSelect={cart.selectLine}
                onChangeQuantity={changeQuantity}
                onRemove={removeLine}
              />
            )}
          </section>
        </section>

        <section className={styles.bar} aria-label="Resumo da venda">
          <div className={styles.subtotal}>
            <span className={styles.subtotalLabel}>
              Subtotal ({describeLineCount(cart.summary.lineCount)})
            </span>
            <span className={styles.subtotalValue}>
              {formatPriceInCents(cart.summary.subtotalInCents)}
            </span>
          </div>
          <div className={styles.actions}>
            <Button
              variant="subtle"
              onClick={() => {
                cancelItem();
                // O ESC é o atalho do teclado: depois do botão, a busca.
                focusSearch();
              }}
              disabled={empty}
            >
              <Kbd>ESC</Kbd> Cancelar Item
            </Button>
            <Button
              variant="primary"
              className={styles.finish}
              onClick={(event) =>
                openPayment(event.detail > 0 ? 'search' : event.currentTarget)
              }
              disabled={empty}
            >
              <Kbd tone="light">F4</Kbd> Finalizar Venda
              <IconArrowRight />
            </Button>
          </div>
        </section>
      </div>

      {paymentOpen && (
        <PaymentDialog
          lines={cart.lines}
          saving={saving}
          saveError={saveError}
          onConfirm={confirmPayment}
          onCancel={closePayment}
        />
      )}
    </div>
  );
}
