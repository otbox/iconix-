import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react';
import { useCart } from '../../../application/sale/useCart.js';
import { useProducts } from '../../../application/sale/useProducts.js';
import { useRegisterSale } from '../../../application/sale/useRegisterSale.js';
import { formatPriceInCents } from '../../../domain/money/money.js';
import {
  describeBagCount,
  describeLineCount,
} from '../../../domain/sale/cart.js';
import type { PdvProduct } from '../../../domain/sale/product.types.js';
import {
  buildReceiptText,
  buildWhatsAppShareUrl,
} from '../../../domain/sale/receipt.js';
import type { RegisteredSale } from '../../../domain/sale/sale.types.js';
import { TERMINAL_SESSION } from '../../../infrastructure/api/terminalSession.js';
import { openExternalUrl } from '../../../infrastructure/browser/openExternalUrl.js';
import { Button } from '../../components/Button/Button.js';
import { IconArrowRight } from '../../components/icons.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import type { ShortcutKey } from '../../navigation.js';
import { PaymentDialog, type PaymentConfirmation } from './PaymentDialog.js';
import { ProductSearch } from './ProductSearch.js';
import { CartLines } from './SaleLines.js';
import { SaleSuccess } from './SaleSuccess.js';
import styles from './SalePage.module.css';

export type SalePageHandle = {
  /**
   * Executa o atalho conforme a etapa da venda. Devolve true quando a tecla
   * foi usada, para a moldura impedir a ação padrão da janela.
   */
  handleShortcut: (key: ShortcutKey, event?: KeyboardEvent) => boolean;
};

type SalePageProps = {
  ref?: Ref<SalePageHandle>;
  /** Escondida (não desmontada) quando o menu mostra outra página: a sacola não se perde. */
  hidden: boolean;
  onSaleRegistered: () => void;
};

type Stage =
  | { kind: 'cart' }
  | { kind: 'payment' }
  | { kind: 'success'; sale: RegisteredSale };

// No Enter da tela de sucesso, botões e campos fazem a própria ação.
function isInteractiveTarget(target: EventTarget | null | undefined) {
  return (
    target instanceof Element &&
    target.closest('button, a, input, textarea, select, [role="option"]') !==
      null
  );
}

export function SalePage({ ref, hidden, onSaleRegistered }: SalePageProps) {
  const products = useProducts();
  const cart = useCart();
  const { register, saving, error: saveError, clearError } = useRegisterSale();
  const [stage, setStage] = useState<Stage>({ kind: 'cart' });
  const [notice, setNotice] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const receiptRef = useRef<HTMLElement>(null);
  // Para onde o foco vai quando a sacola volta para a tela: a busca (venda
  // nova) ou o botão que abriu o pagamento.
  const pendingFocus = useRef<'search' | HTMLElement | null>('search');

  function focusSearch() {
    searchRef.current?.focus();
    searchRef.current?.select();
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
  }, [stage]);

  function addProduct(product: PdvProduct) {
    cart.addProduct(product);
    setNotice(null);
  }

  function cancelItem(): boolean {
    const removed = cart.cancelSelectedOrLast();
    if (!removed) return false;
    setNotice(`Item cancelado: ${removed.product.name}`);
    return true;
  }

  function openPayment() {
    if (cart.lines.length === 0) {
      setNotice('A sacola está vazia: passe um item antes de finalizar.');
      focusSearch();
      return;
    }
    pendingFocus.current =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : 'search';
    clearError();
    setNotice(null);
    setStage({ kind: 'payment' });
  }

  function closePayment() {
    if (saving) return;
    setStage({ kind: 'cart' });
  }

  async function confirmPayment({
    discountInCents,
    receivedInCents,
    result,
  }: PaymentConfirmation) {
    const sale = await register({
      lines: cart.lines,
      subtotalInCents: cart.summary.subtotalInCents,
      discountInCents,
      totalInCents: result.totalInCents,
      paymentMethod: 'cash',
      receivedInCents,
      changeInCents: result.changeInCents,
      operatorName: TERMINAL_SESSION.operatorName,
    });
    if (!sale) return;
    cart.clear();
    setStage({ kind: 'success', sale });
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

  function shareReceipt(sale: RegisteredSale) {
    const text = buildReceiptText(sale, TERMINAL_SESSION.storeBrand);
    void openExternalUrl(buildWhatsAppShareUrl(text));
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
          openPayment();
          return true;
        }
        if (key === 'F8') {
          setNotice('Sangria / Suprimento (F8) ainda está em construção.');
          return true;
        }
        if (key === 'Escape') return cancelItem();
        return false;
      case 'payment':
        if (key === 'Escape') {
          closePayment();
          return true;
        }
        // As teclas F não fazem nada com o pagamento aberto.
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

  useImperativeHandle(ref, () => ({ handleShortcut }));

  if (stage.kind === 'success') {
    const { sale } = stage;
    return (
      <div className={styles.page} hidden={hidden}>
        <SaleSuccess
          sale={sale}
          headingRef={successHeadingRef}
          receiptRef={receiptRef}
          onPrint={printReceipt}
          onShare={() => shareReceipt(sale)}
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
      <div className={styles.saleArea} inert={paymentOpen}>
        <section className={styles.card} aria-labelledby="sale-title">
          <header className={styles.cardHeader}>
            <h1 id="sale-title" className={styles.title}>
              Venda em andamento
            </h1>
            <p className={styles.subtitle}>Leitor de código de barras pronto</p>
          </header>

          <ProductSearch
            products={products}
            onAddProduct={addProduct}
            inputRef={searchRef}
          />

          <p className={styles.notice} role="status">
            {notice}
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
                Nenhum item na sacola. Busque pelo nome, SKU ou código (F2), ou
                passe o produto no leitor.
              </p>
            ) : (
              <CartLines
                lines={cart.lines}
                selectedProductId={cart.selectedProductId}
                onSelect={cart.selectLine}
                onChangeQuantity={cart.changeQuantity}
                onRemove={cart.removeLine}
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
            <Button variant="subtle" onClick={cancelItem} disabled={empty}>
              <Kbd>ESC</Kbd> Cancelar Item
            </Button>
            <Button
              variant="primary"
              className={styles.finish}
              onClick={openPayment}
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
          lineCount={cart.summary.lineCount}
          subtotalInCents={cart.summary.subtotalInCents}
          saving={saving}
          saveError={saveError}
          onConfirm={confirmPayment}
          onCancel={closePayment}
        />
      )}
    </div>
  );
}
