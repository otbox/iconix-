import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { useProducts } from '../../../application/product/useProducts.js';
import type { useStock } from '../../../application/stock/useStock.js';
import type { Product } from '../../../domain/product/product.types.js';
import { formatCode } from '../../../domain/product/productCodes.js';
import { regularPrices } from '../../../domain/product/promotion.js';
import type {
  StockItem,
  StockMovementDirection,
  StockMovementInput,
} from '../../../domain/stock/stock.types.js';
import {
  getLotTotalCost,
  getMovementOutcome,
  getStockSituation,
  isOutflow,
  validateStockMovement,
  type StockMovementOutcome,
  type StockSituation,
} from '../../../domain/stock/stockRules.js';
import { hasModifierKey, isTypingTarget } from '../../hooks/keyboardContext.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { Badge, type BadgeVariant } from '../Badge/Badge.js';
import { Kbd } from '../Kbd/Kbd.js';
import { DiscardConfirmDialog } from '../ProductModal/DiscardConfirmDialog.js';
import { keepTabInside } from '../ProductModal/keepTabInside.js';
import { PricingFields } from '../PricingFields/PricingFields.js';
import {
  getPricingFieldIds,
  PRICING_FIELDS,
  toPricingValues,
  validatePricing,
  type PricingState,
} from '../PricingFields/pricingForm.js';
import { usePricing } from '../PricingFields/usePricing.js';
import {
  IconBreakage,
  IconCash,
  IconCheckCircle,
  IconClipboard,
  IconClose,
  IconReceipt,
  IconReturn,
  IconTruck,
  IconWarning,
} from './PanelIcons.js';
import { ProductCodeField } from './ProductCodeField.js';
import styles from './StockMovementPanel.module.css';
import {
  CONFIRM_LABELS,
  DATE_LABELS,
  formatMoney,
  formatUnits,
  getProductCodeLabel,
  getTodayKey,
  MOVEMENT_FORM_FIELDS,
  OPERATION_LABELS,
  OPERATIONS,
  parseExpiry,
  parseQuantity,
  DIRECTION_LABELS,
  getQuantityLabel,
  SAVED_MESSAGES,
  TOTAL_COST_LABELS,
  validateMovementForm,
  type MovementFormErrors,
  type MovementFormField,
  type PanelOperation,
  type PanelProduct,
  type StockMovementSaved,
} from './stockMovementForm.js';

/** O estoque como o useStock entrega: o da página ou o do próprio painel. */
export type StockState = ReturnType<typeof useStock>;

export interface StockMovementDialogProps {
  stock: StockState;
  initialOperation: PanelOperation;
  initialProductId: string | null;
  initialQuantity: number | null;
  onClose: () => void;
  /** Depois de gravar e antes de fechar. */
  onSaved: (saved: StockMovementSaved) => void;
  /** Recebe o foco ao fechar quando quem abriu não está mais na tela. */
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

// Ids dos campos de custo e preço, que o bloco de precificação desenha.
const PRICING_FIELD_IDS = getPricingFieldIds('stock-movement');

// Elemento que recebe o foco quando o campo tem erro.
const FIELD_IDS: Record<MovementFormField, string> = {
  product: 'stock-movement-code',
  invoiceNumber: 'stock-movement-invoice',
  date: 'stock-movement-date',
  quantity: 'stock-movement-quantity',
  ...PRICING_FIELD_IDS,
  expiry: 'stock-movement-expiry',
};

// Fornecedor: texto livre e opcional, sem erro próprio (#258).
const SUPPLIER_INPUT_ID = 'stock-movement-supplier';

function errorIdOf(field: MovementFormField): string {
  return `${FIELD_IDS[field]}-error`;
}

const OPERATION_ICONS: Record<PanelOperation, ComponentType> = {
  purchase: IconTruck,
  return: IconReturn,
  supplier_return: IconReturn,
  adjustment: IconClipboard,
  breakage: IconBreakage,
};

// Motivos comuns (os do protótipo da #176), sugeridos no campo; a pessoa
// pode escrever outro.
const REASON_SUGGESTIONS: Record<PanelOperation, readonly string[]> = {
  purchase: [],
  return: ['Cliente desistiu da compra', 'Troca', 'Defeito'],
  supplier_return: ['Defeito de fábrica', 'Pedido errado', 'Validade curta'],
  adjustment: [
    'Conferência de prateleira',
    'Ajuste de contagem periódica',
    'Consumo interno / Degustação',
  ],
  breakage: [
    'Produto avariado',
    'Validade vencida',
    'Embalagem violada',
    'Furto / Extravio',
  ],
};

const SITUATION_BADGES: Record<
  StockSituation,
  { variant: BadgeVariant; label: string }
> = {
  critical: { variant: 'restock', label: 'CRÍTICO' },
  warning: { variant: 'attention', label: 'ATENÇÃO' },
  normal: { variant: 'normal', label: 'NORMAL' },
};

function FieldError({
  field,
  errors,
}: {
  field: MovementFormField;
  errors: MovementFormErrors;
}) {
  if (!errors[field]) return null;
  return (
    <p id={errorIdOf(field)} className={styles.fieldError}>
      {errors[field]}
    </p>
  );
}

// "Estoque: 04 un + 56 un = 60 un", com o selo do que o resultado quer dizer.
function ResultSummary({
  stock,
  operation,
  direction,
  outcome,
  quantity,
}: {
  stock: StockItem;
  operation: PanelOperation;
  direction: StockMovementDirection;
  outcome: StockMovementOutcome;
  quantity: number;
}) {
  const { unit } = stock;
  const exceeds =
    validateStockMovement(
      stock.currentStock,
      operation,
      quantity,
      direction,
    ) === 'exceedsStock';
  const tone = exceeds || outcome.situation === 'critical' ? 'warning' : 'ok';
  const badge = exceeds
    ? { variant: 'restock' as const, text: 'Maior que o estoque' }
    : outcome.reachesIdeal
      ? { variant: 'goal' as const, text: 'Meta Ideal Atingida ✓' }
      : outcome.situation === 'critical'
        ? { variant: 'restock' as const, text: 'Ainda abaixo do mínimo' }
        : { variant: 'inStock' as const, text: 'Acima do mínimo' };

  const sign = isOutflow(operation, direction) ? '−' : '+';

  return (
    <div className={`${styles.result} ${styles[tone]}`}>
      <span className={styles.resultIcon}>
        {tone === 'ok' ? <IconCheckCircle /> : <IconWarning />}
      </span>
      <p className={styles.resultText}>
        Estoque: <strong>{formatUnits(outcome.previousStock, unit)}</strong>{' '}
        {sign}{' '}
        {/* O que entra ou sai vai sem o zero à esquerda: "04 un − 2 un =
            02 un". */}
        <span className={styles.resultDelta}>
          {quantity} {unit}
        </span>{' '}
        ={' '}
        <strong className={styles.resultTotal}>
          {formatUnits(outcome.resultingStock, unit)}
        </strong>
      </p>
      <Badge variant={badge.variant} className={styles.resultBadge}>
        {badge.text}
      </Badge>
    </div>
  );
}

// O preço base e o desconto do Pix que a compra muda no produto; o que ficou
// igual não vai no corpo.
function changedPrices(
  product: Product,
  state: PricingState,
): Pick<StockMovementInput, 'basePrice' | 'pixDiscountPercent'> {
  const prices = toPricingValues(state);
  if (!prices) return {};
  return {
    ...(prices.basePrice !== regularPrices(product).basePrice
      ? { basePrice: prices.basePrice }
      : {}),
    ...(prices.pixDiscountPercent !== product.pixDiscountPercent
      ? { pixDiscountPercent: prices.pixDiscountPercent }
      : {}),
  };
}

// Painel lateral "Nova Entrada & Movimentação" do Figma (frame Html → Body):
// registra a chegada de mercadoria ou corrige o estoque. Fica montado
// só enquanto está aberto, então cada abertura começa do zero e busca os
// produtos de novo (um preço trocado em Produtos já aparece aqui).
export function StockMovementDialog({
  stock,
  initialOperation,
  initialProductId,
  initialQuantity,
  onClose,
  onSaved,
  fallbackFocusRef,
}: StockMovementDialogProps) {
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const {
    products,
    loading: productsLoading,
    error: productsError,
    refetch: refetchProducts,
  } = useProducts();
  const panelProducts = useMemo(
    () =>
      products.map((product): PanelProduct => ({
        product,
        stock: stock.itemsByProductId.get(product.id),
      })),
    [products, stock.itemsByProductId],
  );

  const dialogRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const quantityInputRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);
  // Onde estava o foco quando a pergunta de descarte abriu.
  const focusBeforeDiscardRef = useRef<HTMLElement | null>(null);

  const [today] = useState(() => getTodayKey());
  const [operation, setOperation] = useState(initialOperation);
  // O ajuste manual tira por padrão (o caso mais comum); "Somar" inverte.
  const [direction, setDirection] = useState<StockMovementDirection>('out');
  const [selectedId, setSelectedId] = useState(initialProductId);
  // Null enquanto o campo mostra o produto escolhido; o texto, ao digitar.
  const [codeQuery, setCodeQuery] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  // Null segue a quantidade padrão: 1. Um "Repor" sem nada a repor
  // (quantidade zero) também abre no padrão.
  const [typedQuantity, setTypedQuantity] = useState<string | null>(
    initialQuantity !== null && initialQuantity > 0
      ? String(initialQuantity)
      : null,
  );
  const [initialTypedQuantity] = useState(typedQuantity);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  // Null segue o fornecedor do produto (ou o da última entrada).
  const [supplierText, setSupplierText] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState('');
  const [lot, setLot] = useState('');
  const [expiryText, setExpiryText] = useState('');
  const [fieldErrors, setFieldErrors] = useState<MovementFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const isPurchase = operation === 'purchase';
  const isAdjustment = operation === 'adjustment';
  const selected = panelProducts.find(
    (candidate) => candidate.product.id === selectedId,
  );
  const selectedStock = selected?.stock ?? null;
  const loadingData = productsLoading || stock.loading;
  const loadError = productsError ?? stock.error;
  const codeValue =
    codeQuery ?? (selected ? getProductCodeLabel(selected) : '');
  const quantityText = typedQuantity ?? '1';
  const quantity = parseQuantity(quantityText);
  const outcome =
    selectedStock && quantity !== null
      ? getMovementOutcome(selectedStock, operation, quantity, direction)
      : null;

  // O fornecedor continua texto livre e opcional (#258). O padrão é o
  // fornecedor cadastrado do produto (#299) e, sem ele, o da última entrada.
  const productSupplierName = selected?.product.supplierName ?? null;
  const supplierValue =
    supplierText ??
    productSupplierName ??
    selectedStock?.lastEntry?.supplierName ??
    '';
  const supplierName = supplierValue.trim();
  // Com o nome do fornecedor do produto, a movimentação fica ligada a ele.
  const supplierId =
    productSupplierName && supplierName === productSupplierName
      ? (selected?.product.supplierId ?? null)
      : null;

  // Custo, preço e desconto do Pix recomeçam do produto escolhido e também ao
  // entrar ou sair da compra, para o que foi digitado lá não ficar na tela das
  // outras operações. Só a compra grava o custo, o preço e o desconto do Pix; nas
  // outras o bloco só mostra o que o produto tem. No ajuste (saída) o custo é
  // fixo, o do produto; na devolução ele só serve para o custo total.
  const pricingSource = selected
    ? {
        costPrice: selected.product.costPrice,
        // O preço normal: em promoção, o basePrice é o promocional (#243).
        basePrice: regularPrices(selected.product).basePrice,
        pixDiscountPercent: selected.product.pixDiscountPercent,
      }
    : undefined;
  const pricing = usePricing({
    source: pricingSource,
    sourceKey: `${selected?.product.id ?? ''}:${isPurchase ? 'purchase' : 'other'}`,
    onChange: clearPricingErrors,
  });
  const unitCostCents = pricing.resolved.costCents;
  const totalCost =
    unitCostCents !== undefined && quantity !== null
      ? getLotTotalCost(unitCostCents, quantity)
      : null;

  // Algo se perde ao fechar: um campo diferente de como o painel abriu. A
  // troca de aba sozinha não conta.
  const hasUnsavedData =
    selectedId !== initialProductId ||
    Boolean(codeQuery?.trim()) ||
    typedQuantity !== initialTypedQuantity ||
    Boolean(invoiceNumber.trim()) ||
    supplierText !== null ||
    date !== today ||
    Boolean(reason.trim()) ||
    pricing.edited ||
    Boolean(lot.trim()) ||
    Boolean(expiryText.trim());

  // Quem abriu o painel ("Repor", "Movimentar", F6...), guardado antes de o
  // foco entrar nele, como no formulário de produto.
  const [trigger] = useState(() => document.activeElement);
  // Sem produto, o foco vai direto para o código, pronto para o leitor. No
  // celular, para o painel, para o teclado não cobrir a tela ao abrir.
  const [focusCodeOnOpen] = useState(() => !initialProductId && !isPhone);

  useEffect(() => {
    // O título da página não sai da tela enquanto o painel está aberto.
    const fallback = fallbackFocusRef?.current;
    if (focusCodeOnOpen) codeInputRef.current?.focus();
    else dialogRef.current?.focus();
    return () => {
      const focusWasLost =
        !document.activeElement || document.activeElement === document.body;
      if (!focusWasLost) return;
      // Aberto pelo F6, não havia botão em foco; e, depois de gravar,
      // a linha pode sair da tela (filtro "Críticos"). Nos dois casos o foco
      // vai para o fallback da página, e não se perde.
      const canReturn =
        trigger instanceof HTMLElement &&
        trigger !== document.body &&
        trigger.isConnected;
      if (canReturn) trigger.focus();
      else fallback?.focus();
    };
  }, [trigger, focusCodeOnOpen, fallbackFocusRef]);

  // Esc, clique fora, "ESC ×" e "Cancelar" passam por aqui. Com dados
  // preenchidos, pergunta antes; durante a gravação, não fecha.
  const requestClose = useCallback(() => {
    if (stock.saving) return;
    if (!hasUnsavedData) {
      onClose();
      return;
    }
    const active = document.activeElement;
    focusBeforeDiscardRef.current =
      active instanceof HTMLElement && dialogRef.current?.contains(active)
        ? active
        : dialogRef.current;
    setConfirmingDiscard(true);
  }, [stock.saving, hasUnsavedData, onClose]);

  const focusCodeField = useCallback(() => {
    codeInputRef.current?.focus();
  }, []);

  // Teclas F valem em qualquer ponto do painel, até dentro dos campos: F6
  // confirma (o "F6 / ↵" do botão) e F2 volta ao código. Os atalhos da
  // página ficam quietos enquanto o painel está aberto (aria-modal).
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Com a pergunta aberta, o Esc fica com a opção que não perde nada.
        if (confirmingDiscard) setConfirmingDiscard(false);
        // Já atendido pela lista de sugestões, que só se fecha.
        else if (!e.defaultPrevented) requestClose();
        return;
      }
      if (confirmingDiscard || e.repeat || hasModifierKey(e)) return;
      if (e.key === 'F6') {
        e.preventDefault();
        formRef.current?.requestSubmit();
      } else if (e.key === 'F2') {
        e.preventDefault();
        focusCodeField();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [confirmingDiscard, requestClose, focusCodeField]);

  // Ao continuar editando, o foco volta para onde estava.
  useEffect(() => {
    if (confirmingDiscard) return;
    focusBeforeDiscardRef.current?.focus();
    focusBeforeDiscardRef.current = null;
  }, [confirmingDiscard]);

  // O erro da gravação fica no fim do formulário, fora da vista no celular.
  useEffect(() => {
    if (formError) formErrorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [formError]);

  function clearErrors(...fields: MovementFormField[]) {
    if (!fields.some((field) => fieldErrors[field])) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      for (const field of fields) delete next[field];
      return next;
    });
  }

  function errorAttributes(field: MovementFormField) {
    return fieldErrors[field]
      ? { 'aria-invalid': true, 'aria-describedby': errorIdOf(field) }
      : {};
  }

  // Depois de um envio recusado, a mensagem de custo, preço ou desconto some
  // assim que o bloco passa a valer.
  function clearPricingErrors(next: PricingState) {
    const remaining = validatePricing(next);
    clearErrors(...PRICING_FIELDS.filter((field) => !remaining[field]));
  }

  // O fornecedor segue o produto novo; o custo e o preço seguem pela
  // origem do bloco de precificação.
  function resetProductDefaults() {
    setSupplierText(null);
  }

  function selectProduct(product: PanelProduct) {
    setSelectedId(product.product.id);
    setCodeQuery(null);
    setNotFound(false);
    resetProductDefaults();
    clearErrors('product', 'quantity');
    // Próximo passo: a quantidade, já marcada para digitar por cima.
    quantityInputRef.current?.focus();
    quantityInputRef.current?.select();
  }

  function typeCode(text: string) {
    setCodeQuery(text);
    setNotFound(false);
    clearErrors('product');
    // Mexer no código desfaz a escolha: as seções 2 e 3 esperam o produto.
    if (selectedId !== null) {
      setSelectedId(null);
      resetProductDefaults();
    }
  }

  function changeOperation(next: PanelOperation) {
    setOperation(next);
    clearErrors('invoiceNumber', 'quantity');
  }

  function stepQuantity(step: number) {
    setTypedQuantity(String(Math.max(1, (quantity ?? 0) + step)));
    clearErrors('quantity');
  }

  function handleDialogKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    keepTabInside(e, e.currentTarget);
    if (hasModifierKey(e.nativeEvent)) return;
    // "L Leitor": vai para o código, menos quando a pessoa digita um texto.
    if ((e.key === 'l' || e.key === 'L') && !isTypingTarget(e.target)) {
      e.preventDefault();
      focusCodeField();
      return;
    }
    // Enter com o foco no próprio painel (logo depois de abrir) confirma.
    if (e.key === 'Enter' && e.target === e.currentTarget) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    }
  }

  function retryLoad() {
    refetchProducts();
    stock.reload();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (stock.saving) return;
    const errors = validateMovementForm({
      operation,
      direction,
      stock: selectedStock,
      invoiceNumber,
      date,
      today,
      quantityText,
      pricing: pricing.state,
      expiryText,
    });
    // O campo já precisa estar marcado como inválido quando o foco chegar.
    flushSync(() => {
      setFieldErrors(errors);
      setFormError(null);
    });
    const firstInvalid = MOVEMENT_FORM_FIELDS.find((field) => errors[field]);
    if (firstInvalid) {
      document.getElementById(FIELD_IDS[firstInvalid])?.focus();
      return;
    }
    if (!selected || quantity === null) return;

    const movement: StockMovementInput = {
      productId: selected.product.id,
      type: operation,
      quantity,
      // Só o ajuste manual tem sentido; nos outros, o tipo já diz.
      ...(operation === 'adjustment' ? { direction } : {}),
      date,
      supplierName: isPurchase ? supplierName || null : null,
      ...(isPurchase && supplierId ? { supplierId } : {}),
      invoiceNumber: isPurchase ? invoiceNumber.trim() || null : null,
      // Sem custo digitado, a movimentação fica sem custo e o do produto não muda.
      unitCost: pricing.state.costText.trim() ? (unitCostCents ?? null) : null,
      // A compra reprecifica o produto, mas só manda o que mudou.
      ...(isPurchase ? changedPrices(selected.product, pricing.state) : {}),
      lot: lot.trim() || null,
      expiresAt: parseExpiry(expiryText) ?? null,
      reason: isPurchase ? null : reason.trim() || null,
    };
    const result = await stock.registerMovement(movement);
    if (result.status === 'error') {
      setFormError(result.message);
      return;
    }
    onSaved({
      item: result.item,
      movement,
      message: SAVED_MESSAGES[operation],
    });
    onClose();
  }

  const situationBadge = selectedStock
    ? SITUATION_BADGES[getStockSituation(selectedStock)]
    : null;
  const location = selectedStock
    ? [selectedStock.location, selectedStock.sublocation]
        .filter(Boolean)
        .join(', ')
    : '';
  const quantitySign = isOutflow(operation, direction) ? '−' : '+';
  const reasonListId = `stock-movement-reasons-${operation}`;

  return (
    <div
      className={styles.overlay}
      onClick={(e) => e.target === e.currentTarget && requestClose()}
    >
      <div
        ref={dialogRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-movement-title"
        aria-describedby="stock-movement-subtitle"
        tabIndex={-1}
        inert={confirmingDiscard}
        onKeyDown={handleDialogKeyDown}
      >
        <header className={styles.header}>
          <div className={styles.headerTop}>
            <h2 id="stock-movement-title" className={styles.title}>
              <span className={styles.titleDot} aria-hidden="true" />
              <span className={styles.titleText}>
                Nova Entrada & Movimentação
              </span>
              <span className={styles.titleKey} aria-hidden="true">
                <Kbd tone="onPrimary">F6</Kbd>
              </span>
            </h2>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={requestClose}
              disabled={stock.saving}
              aria-label="Fechar"
              aria-keyshortcuts="Escape"
            >
              <span className={styles.closeKey} aria-hidden="true">
                ESC
              </span>
              <IconClose />
            </button>
          </div>
          <p id="stock-movement-subtitle" className={styles.subtitle}>
            Registre a compra de mercadoria ou faça um ajuste manual do estoque.
          </p>
        </header>

        <form
          ref={formRef}
          className={styles.form}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className={styles.body}>
            {/* 1. Identificação do produto */}
            <section
              className={styles.card}
              aria-labelledby="stock-movement-section-product"
            >
              <div className={styles.cardHeader}>
                <h3
                  id="stock-movement-section-product"
                  className={styles.cardTitle}
                >
                  <IconClipboard />
                  1. Identificação do produto
                </h3>
                {selected && (
                  <Badge variant="highlight">Item Selecionado</Badge>
                )}
              </div>
              <label className={styles.label} htmlFor={FIELD_IDS.product}>
                Código de Barras (EAN) ou Código Interno
              </label>
              <ProductCodeField
                id={FIELD_IDS.product}
                inputRef={codeInputRef}
                products={panelProducts}
                value={codeValue}
                typing={codeQuery !== null}
                onType={typeCode}
                onSelect={selectProduct}
                onConfirmSelection={() => quantityInputRef.current?.focus()}
                notFound={notFound}
                onNotFound={() => setNotFound(true)}
                error={fieldErrors.product}
                errorId={errorIdOf('product')}
              />
              {/* A região existe desde o começo: o leitor de tela só anuncia
                  mudanças numa região que já estava na página. */}
              <p role="status" className={styles.loadStatus}>
                {loadingData && !loadError ? 'Carregando produtos...' : ''}
              </p>
              {loadError && (
                <div role="alert" className={styles.loadError}>
                  {loadError}
                  <button
                    type="button"
                    className={styles.retryBtn}
                    onClick={retryLoad}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
              {selected && selectedStock && situationBadge && (
                <div className={styles.productCard}>
                  <span className={styles.productThumb}>
                    {selected.product.imageUrl && (
                      <img src={selected.product.imageUrl} alt="" />
                    )}
                  </span>
                  <div className={styles.productInfo}>
                    <p className={styles.productName}>
                      {selected.product.name}
                    </p>
                    {/* O "•" vai junto com o que vem depois, para a linha
                        quebrar sem deixar um ponto sozinho no fim. */}
                    <p className={styles.productMeta}>
                      <span className={styles.productCode}>
                        {formatCode(selected.product.code)}
                      </span>
                      {[selected.product.category, location]
                        .filter(Boolean)
                        .map((text) => (
                          <span key={text}>
                            <span aria-hidden="true">• </span>
                            {text}
                          </span>
                        ))}
                    </p>
                  </div>
                  <Badge
                    variant={situationBadge.variant}
                    className={styles.productBadge}
                  >
                    {selectedStock.currentStock}{' '}
                    {selectedStock.unit.toUpperCase()} ({situationBadge.label})
                  </Badge>
                </div>
              )}
            </section>

            {/* 2. Dados da movimentação */}
            <section
              className={styles.card}
              aria-labelledby="stock-movement-section-data"
            >
              <div className={styles.cardHeader}>
                <h3
                  id="stock-movement-section-data"
                  className={styles.cardTitle}
                >
                  <IconReceipt />
                  2. Dados da movimentação
                </h3>
              </div>

              <fieldset className={styles.operationGroup}>
                <legend className={`${styles.label} ${styles.legend}`}>
                  Tipo de Operação
                </legend>
                <div className={styles.operationGrid}>
                  {OPERATIONS.map((option) => {
                    const OperationIcon = OPERATION_ICONS[option];
                    return (
                      <label key={option} className={styles.operation}>
                        <input
                          type="radio"
                          name="stock-movement-operation"
                          value={option}
                          checked={operation === option}
                          onChange={() => changeOperation(option)}
                          className={styles.operationInput}
                        />
                        <span className={styles.operationTile}>
                          <OperationIcon />
                          {OPERATION_LABELS[option]}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {operation === 'adjustment' && (
                <fieldset className={styles.operationGroup}>
                  <legend className={`${styles.label} ${styles.legend}`}>
                    O ajuste
                  </legend>
                  <div className={styles.directionGroup}>
                    {(['out', 'in'] as const).map((option) => (
                      <label key={option} className={styles.operation}>
                        <input
                          type="radio"
                          name="stock-movement-direction"
                          value={option}
                          checked={direction === option}
                          onChange={() => {
                            setDirection(option);
                            clearErrors('quantity');
                          }}
                          className={styles.operationInput}
                        />
                        <span className={styles.operationTile}>
                          {DIRECTION_LABELS[option]}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              <div className={`${styles.row} ${styles.invoiceRow}`}>
                {isPurchase ? (
                  <fieldset className={styles.field}>
                    <legend className={`${styles.label} ${styles.legend}`}>
                      Fornecedor e NF-e (opcionais)
                    </legend>
                    <div
                      className={`${styles.invoiceBox}${
                        fieldErrors.invoiceNumber ? ` ${styles.invalid}` : ''
                      }`}
                    >
                      <span className={styles.invoicePrefix} aria-hidden="true">
                        NF-e
                      </span>
                      <input
                        id={FIELD_IDS.invoiceNumber}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={9}
                        className={styles.invoiceInput}
                        style={
                          {
                            '--digits': invoiceNumber.length,
                          } as CSSProperties
                        }
                        placeholder="NF-e"
                        aria-label="Número da NF-e (opcional)"
                        value={invoiceNumber}
                        onChange={(e) => {
                          setInvoiceNumber(e.target.value.replace(/\D/g, ''));
                          clearErrors('invoiceNumber');
                        }}
                        {...errorAttributes('invoiceNumber')}
                      />
                      <span className={styles.invoiceDash} aria-hidden="true">
                        -
                      </span>
                      <input
                        id={SUPPLIER_INPUT_ID}
                        type="text"
                        autoComplete="off"
                        maxLength={120}
                        className={styles.supplierInput}
                        placeholder="Fornecedor (opcional)"
                        aria-label="Fornecedor (opcional)"
                        value={supplierValue}
                        onChange={(e) => setSupplierText(e.target.value)}
                      />
                    </div>
                    <FieldError field="invoiceNumber" errors={fieldErrors} />
                  </fieldset>
                ) : (
                  <div className={styles.field}>
                    <label
                      className={styles.label}
                      htmlFor="stock-movement-reason"
                    >
                      Motivo{' '}
                      <span className={styles.labelNote}>(opcional)</span>
                    </label>
                    <input
                      id="stock-movement-reason"
                      type="text"
                      className={styles.input}
                      maxLength={120}
                      list={reasonListId}
                      placeholder={
                        operation === 'return'
                          ? 'Ex.: troca'
                          : operation === 'breakage'
                            ? 'Ex.: embalagem violada'
                            : 'Ex.: conferência de prateleira'
                      }
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                    <datalist id={reasonListId}>
                      {REASON_SUGGESTIONS[operation].map((suggestion) => (
                        <option key={suggestion} value={suggestion} />
                      ))}
                    </datalist>
                  </div>
                )}

                <div className={styles.field}>
                  <label className={styles.label} htmlFor={FIELD_IDS.date}>
                    {DATE_LABELS[operation]}
                  </label>
                  <div
                    className={`${styles.dateBox}${
                      fieldErrors.date ? ` ${styles.invalid}` : ''
                    }`}
                  >
                    {date === today && (
                      <span className={styles.datePrefix}>Hoje,</span>
                    )}
                    <input
                      id={FIELD_IDS.date}
                      type="date"
                      className={styles.dateInput}
                      max={today}
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        clearErrors('date');
                      }}
                      {...errorAttributes('date')}
                    />
                  </div>
                  <FieldError field="date" errors={fieldErrors} />
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor={FIELD_IDS.quantity}>
                  {getQuantityLabel(operation, direction)}
                </label>
                <div className={styles.stepper}>
                  <button
                    type="button"
                    className={styles.stepBtn}
                    aria-label="Diminuir quantidade"
                    onClick={() => stepQuantity(-1)}
                  >
                    -
                  </button>
                  {/* O quadro todo leva ao campo: o número fica no meio, com o
                      sinal e a unidade em volta ("+56 un"). */}
                  <div
                    className={`${styles.quantityBox}${
                      fieldErrors.quantity ? ` ${styles.invalid}` : ''
                    }`}
                    onClick={() => quantityInputRef.current?.focus()}
                  >
                    {quantitySign && (
                      <span aria-hidden="true">{quantitySign}</span>
                    )}
                    <input
                      ref={quantityInputRef}
                      id={FIELD_IDS.quantity}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={6}
                      className={styles.quantityInput}
                      style={
                        {
                          '--digits': Math.max(quantityText.length, 1),
                        } as CSSProperties
                      }
                      value={quantityText}
                      onChange={(e) => {
                        setTypedQuantity(e.target.value.replace(/\D/g, ''));
                        clearErrors('quantity');
                      }}
                      {...errorAttributes('quantity')}
                    />
                    <span className={styles.quantityUnit} aria-hidden="true">
                      {selectedStock?.unit ?? 'un'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`${styles.stepBtn} ${styles.stepBtnPrimary}`}
                    aria-label="Aumentar quantidade"
                    onClick={() => stepQuantity(1)}
                  >
                    +
                  </button>
                </div>
                <FieldError field="quantity" errors={fieldErrors} />
              </div>

              {/* Resultado ao vivo: a região é anunciada a cada mudança. */}
              <div role="status" aria-atomic="true">
                {selectedStock && outcome && quantity !== null ? (
                  <ResultSummary
                    stock={selectedStock}
                    operation={operation}
                    direction={direction}
                    outcome={outcome}
                    quantity={quantity}
                  />
                ) : (
                  <p className={styles.resultHint}>
                    {selectedStock
                      ? 'Informe a quantidade para ver o estoque final.'
                      : 'Escolha o produto para ver o estoque final.'}
                  </p>
                )}
              </div>
            </section>

            {/* 3. Custos & precificação */}
            <section
              className={styles.card}
              aria-labelledby="stock-movement-section-costs"
            >
              <div className={styles.cardHeader}>
                <h3
                  id="stock-movement-section-costs"
                  className={styles.cardTitle}
                >
                  <IconCash />
                  3. Custos & Precificação
                </h3>
              </div>

              {isPurchase ? (
                <PricingFields
                  pricing={pricing}
                  errors={fieldErrors}
                  idPrefix="stock-movement"
                  costLabel="Custo Unitário"
                  costHint="Passa a ser o custo do produto."
                />
              ) : (
                <div className={styles.field}>
                  <label className={styles.label} htmlFor={FIELD_IDS.costPrice}>
                    Custo Unitário
                  </label>
                  <div
                    className={`${styles.moneyBox}${
                      isAdjustment ? ` ${styles.readOnlyBox}` : ''
                    }${fieldErrors.costPrice ? ` ${styles.invalid}` : ''}`}
                  >
                    <span className={styles.moneyPrefix}>R$</span>
                    <input
                      id={FIELD_IDS.costPrice}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      className={styles.moneyInput}
                      placeholder="0,00"
                      readOnly={isAdjustment}
                      value={pricing.state.costText}
                      onChange={(e) => pricing.setCost(e.target.value)}
                      {...errorAttributes('costPrice')}
                    />
                  </div>
                  <FieldError field="costPrice" errors={fieldErrors} />
                </div>
              )}

              <div className={styles.field}>
                <label
                  className={styles.label}
                  htmlFor="stock-movement-total-cost"
                >
                  {TOTAL_COST_LABELS[operation]}
                </label>
                <div className={`${styles.moneyBox} ${styles.readOnlyBox}`}>
                  <span className={styles.moneyPrefix}>R$</span>
                  <input
                    id="stock-movement-total-cost"
                    type="text"
                    readOnly
                    className={styles.moneyInput}
                    value={totalCost !== null ? formatMoney(totalCost) : '—'}
                  />
                </div>
              </div>

              {/* Fora da compra, o preço e o desconto do Pix são só do produto:
                  o bloco os mostra, sem editar. */}
              {!isPurchase && (
                <PricingFields
                  pricing={pricing}
                  idPrefix="stock-movement"
                  showCost={false}
                  readOnly
                />
              )}

              <fieldset className={styles.traceability}>
                <legend className={styles.traceabilityLegend}>
                  Rastreabilidade:
                </legend>
                <div className={styles.traceabilityFields}>
                  <label
                    className={styles.traceabilityItem}
                    htmlFor="stock-movement-lot"
                  >
                    Lote:
                  </label>
                  <input
                    id="stock-movement-lot"
                    type="text"
                    autoComplete="off"
                    maxLength={30}
                    className={styles.traceabilityInput}
                    placeholder="L-2024A"
                    value={lot}
                    onChange={(e) => setLot(e.target.value)}
                  />
                  <span aria-hidden="true">•</span>
                  <label
                    className={styles.traceabilityItem}
                    htmlFor={FIELD_IDS.expiry}
                  >
                    Val:
                  </label>
                  <input
                    id={FIELD_IDS.expiry}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={7}
                    className={styles.traceabilityInput}
                    placeholder="12/2026"
                    value={expiryText}
                    onChange={(e) => {
                      setExpiryText(e.target.value);
                      clearErrors('expiry');
                    }}
                    {...errorAttributes('expiry')}
                  />
                </div>
                <FieldError field="expiry" errors={fieldErrors} />
              </fieldset>
            </section>

            {formError && (
              <div ref={formErrorRef} role="alert" className={styles.formError}>
                {formError}
              </div>
            )}
          </div>

          <footer className={styles.footer}>
            <div className={styles.footerActions}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={requestClose}
                disabled={stock.saving}
                aria-keyshortcuts="Escape"
              >
                Cancelar
                <span className={styles.cancelKey} aria-hidden="true">
                  [ESC]
                </span>
              </button>
              <button
                type="submit"
                className={styles.confirmBtn}
                disabled={stock.saving}
                aria-keyshortcuts="F6 Enter"
              >
                <IconCheckCircle size={20} />
                {stock.saving ? 'Salvando...' : CONFIRM_LABELS[operation]}
                <span className={styles.confirmKey} aria-hidden="true">
                  <Kbd tone="onPrimary">F6 / ↵</Kbd>
                </span>
              </button>
            </div>
          </footer>
        </form>
      </div>

      {confirmingDiscard && (
        <DiscardConfirmDialog
          title="Descartar a movimentação?"
          description="Os dados preenchidos no painel serão perdidos. O estoque continua como estava."
          onKeepEditing={() => setConfirmingDiscard(false)}
          onDiscard={onClose}
        />
      )}
    </div>
  );
}
