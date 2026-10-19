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
import { useProductExtras } from '../../../application/product/useProductExtras.js';
import { useProducts } from '../../../application/product/useProducts.js';
import type { useStock } from '../../../application/stock/useStock.js';
import { formatSku } from '../../../domain/product/productCodes.js';
import type {
  StockItem,
  StockMovementDirection,
  StockMovementInput,
  StockMovementType,
} from '../../../domain/stock/stock.types.js';
import {
  getGrossMarginPercent,
  getLotTotalCost,
  getMovementDirection,
  getMovementOutcome,
  getStockSituation,
  validateStockMovement,
  type StockMovementOutcome,
  type StockSituation,
} from '../../../domain/stock/stockRules.js';
import { hasModifierKey, isTypingTarget } from '../../hooks/keyboardContext.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { Badge, type BadgeVariant } from '../Badge/Badge.js';
import { Kbd } from '../Kbd/Kbd.js';
import type { ProductLabel } from '../LabelSheet/LabelSheet.js';
import { DiscardConfirmDialog } from '../ProductModal/DiscardConfirmDialog.js';
import { keepTabInside } from '../ProductModal/keepTabInside.js';
import {
  formatCentsForInput,
  parsePriceToCents,
} from '../ProductModal/priceInput.js';
import {
  IconArchive,
  IconBreakage,
  IconCash,
  IconCheckCircle,
  IconClipboard,
  IconClose,
  IconPlusCircle,
  IconReceipt,
  IconReturn,
  IconSwap,
  IconTruck,
  IconWarning,
} from './PanelIcons.js';
import { ProductCodeField } from './ProductCodeField.js';
import styles from './StockMovementPanel.module.css';
import {
  ADJUSTMENT_NATURES,
  CONFIRM_LABELS,
  DATE_LABELS,
  DIRECTION_CHOICES,
  formatMoney,
  formatPercent,
  formatUnits,
  getProductCodeLabel,
  getQuantityLabel,
  getReasonSuggestions,
  getTodayKey,
  isDirectedOperation,
  MOVEMENT_FORM_FIELDS,
  NATURE_DESCRIPTIONS,
  NATURE_LABELS,
  OPERATION_LABELS,
  OPERATION_TAB,
  OPERATIONS,
  parseExpiry,
  parseQuantity,
  SAVED_MESSAGES,
  TAB_DEFAULT_OPERATION,
  TOTAL_COST_LABELS,
  validateMovementForm,
  type MovementFormErrors,
  type MovementFormField,
  type PanelProduct,
  type StockMovementSaved,
  type StockPanelTab,
} from './stockMovementForm.js';

/** O estoque como o useStock entrega: o da página ou o do próprio painel. */
export type StockState = ReturnType<typeof useStock>;

export interface StockMovementDialogProps {
  stock: StockState;
  initialOperation: StockMovementType;
  initialProductId: string | null;
  initialQuantity: number | null;
  onClose: () => void;
  /** Depois de gravar, com as etiquetas a imprimir (null sem a caixa). */
  onSaved: (saved: StockMovementSaved, labels: ProductLabel[] | null) => void;
  /** Recebe o foco ao fechar quando quem abriu não está mais na tela. */
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

// Elemento que recebe o foco quando o campo tem erro.
const FIELD_IDS: Record<MovementFormField, string> = {
  product: 'stock-movement-code',
  invoiceNumber: 'stock-movement-invoice',
  supplier: 'stock-movement-supplier',
  date: 'stock-movement-date',
  quantity: 'stock-movement-quantity',
  unitCost: 'stock-movement-unit-cost',
  expiry: 'stock-movement-expiry',
};

function errorIdOf(field: MovementFormField): string {
  return `${FIELD_IDS[field]}-error`;
}

const TAB_IDS: Record<StockPanelTab, string> = {
  entry: 'stock-movement-tab-entry',
  adjustment: 'stock-movement-tab-adjustment',
};
const TABPANEL_ID = 'stock-movement-tabpanel';

// Ícones da grade da aba de entrada ("Ajuste / Quebra" junta os dois, como
// no painel do Figma) e das naturezas da aba de ajuste.
const OPERATION_ICONS: Record<StockMovementType, ComponentType> = {
  purchase: IconTruck,
  return: IconReturn,
  adjustment: IconBreakage,
  breakage: IconBreakage,
  inventory: IconArchive,
};

const NATURE_ICONS: Record<StockMovementType, ComponentType> = {
  ...OPERATION_ICONS,
  adjustment: IconSwap,
};

function operationInputId(operation: StockMovementType): string {
  return `stock-movement-operation-${operation}`;
}

// O sentido de cada tipo ao ser escolhido: a devolução de cliente e o
// ajuste que tira, como antes do campo existir.
function getDefaultDirection(
  operation: StockMovementType,
): StockMovementDirection | null {
  return isDirectedOperation(operation)
    ? getMovementDirection(operation)
    : null;
}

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
  operation: StockMovementType;
  direction: StockMovementDirection | null;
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

  const sense = getMovementDirection(operation, direction);
  const sign = sense === null ? '→' : sense === 'out' ? '−' : '+';
  // No inventário a quantidade é a contada: o resultado é ela mesma, e o
  // que importa é a diferença para o que o sistema tinha.
  const difference =
    outcome.delta === 0
      ? 'sem diferença'
      : `${outcome.delta < 0 ? '−' : '+'}${Math.abs(outcome.delta)} ${unit}`;

  return (
    <div className={`${styles.result} ${styles[tone]}`}>
      <span className={styles.resultIcon}>
        {tone === 'ok' ? <IconCheckCircle /> : <IconWarning />}
      </span>
      <p className={styles.resultText}>
        Estoque: <strong>{formatUnits(outcome.previousStock, unit)}</strong>{' '}
        {sign}{' '}
        {operation === 'inventory' ? (
          <>
            <strong className={styles.resultTotal}>
              {formatUnits(outcome.resultingStock, unit)}
            </strong>{' '}
            <span className={styles.resultDelta}>({difference})</span>
          </>
        ) : (
          <>
            {/* O que entra ou sai vai sem o zero à esquerda: "04 un − 2 un
                = 02 un". */}
            <span className={styles.resultDelta}>
              {quantity} {unit}
            </span>{' '}
            ={' '}
            <strong className={styles.resultTotal}>
              {formatUnits(outcome.resultingStock, unit)}
            </strong>
          </>
        )}
      </p>
      <Badge variant={badge.variant} className={styles.resultBadge}>
        {badge.text}
      </Badge>
    </div>
  );
}

function toProductLabel({ product, extras }: PanelProduct): ProductLabel {
  return {
    id: product.id,
    name: product.name,
    cashPrice: product.cashPrice,
    sku: extras.sku,
    barcode: extras.barcode,
  };
}

// Painel lateral "Nova Entrada & Movimentação" do Figma (frame Html → Body):
// registra a chegada de mercadoria por NF ou corrige o estoque. Fica montado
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
  const { extrasById } = useProductExtras(products);
  const panelProducts = useMemo(
    () =>
      products.flatMap((product): PanelProduct[] => {
        const extras = extrasById.get(product.id);
        return extras
          ? [{ product, extras, stock: stock.itemsByProductId.get(product.id) }]
          : [];
      }),
    [products, extrasById, stock.itemsByProductId],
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
  // Sentido da devolução e do ajuste; null nos outros tipos.
  const [direction, setDirection] = useState(() =>
    getDefaultDirection(initialOperation),
  );
  const [selectedId, setSelectedId] = useState(initialProductId);
  // Null enquanto o campo mostra o produto escolhido; o texto, ao digitar.
  const [codeQuery, setCodeQuery] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  // Null segue a quantidade padrão: 1, ou no inventário o estoque que o
  // sistema tem, que a pessoa corrige com o que contou. Um "Repor" sem nada
  // a repor (quantidade zero) também abre no padrão.
  const [typedQuantity, setTypedQuantity] = useState<string | null>(
    initialQuantity !== null && initialQuantity > 0
      ? String(initialQuantity)
      : null,
  );
  const [initialTypedQuantity] = useState(typedQuantity);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  // Null segue o fornecedor da última entrada do produto.
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState('');
  // Null segue os preços do produto, que mudam com ele.
  const [unitCostText, setUnitCostText] = useState<string | null>(null);
  const [suggestedPriceText, setSuggestedPriceText] = useState<string | null>(
    null,
  );
  const [lot, setLot] = useState('');
  const [expiryText, setExpiryText] = useState('');
  // Marcada na entrada, como no Figma; no ajuste não há etiqueta nova.
  const [printLabels, setPrintLabels] = useState(
    OPERATION_TAB[initialOperation] === 'entry',
  );
  const [fieldErrors, setFieldErrors] = useState<MovementFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const tab = OPERATION_TAB[operation];
  const isPurchase = operation === 'purchase';
  const selected = panelProducts.find(
    (candidate) => candidate.product.id === selectedId,
  );
  const selectedStock = selected?.stock ?? null;
  const loadingData = productsLoading || stock.loading;
  const loadError = productsError ?? stock.error;
  const codeValue =
    codeQuery ?? (selected ? getProductCodeLabel(selected) : '');
  const quantityText =
    typedQuantity ??
    String(operation === 'inventory' ? (selectedStock?.currentStock ?? 0) : 1);
  const quantity = parseQuantity(quantityText);
  const outcome =
    selectedStock && quantity !== null
      ? getMovementOutcome(selectedStock, operation, quantity, direction)
      : null;

  const defaultSupplierId =
    stock.suppliers.find(
      (supplier) => supplier.name === selectedStock?.lastEntry?.supplierName,
    )?.id ?? '';
  const effectiveSupplierId = supplierId ?? defaultSupplierId;

  const unitCostValue =
    unitCostText ??
    (selected ? formatCentsForInput(selected.product.costPrice) : '');
  const suggestedPriceValue =
    suggestedPriceText ??
    (selected ? formatCentsForInput(selected.product.cashPrice) : '');
  const unitCostCents = parsePriceToCents(unitCostValue);
  const suggestedPriceCents = parsePriceToCents(suggestedPriceValue);
  // Unidades que mudam de lugar: no inventário, a diferença para o contado.
  const movedUnits = outcome
    ? Math.abs(outcome.delta)
    : operation === 'inventory'
      ? null
      : quantity;
  const totalCost =
    unitCostCents !== undefined && movedUnits !== null
      ? getLotTotalCost(unitCostCents, movedUnits)
      : null;
  const margin =
    unitCostCents !== undefined && suggestedPriceCents !== undefined
      ? getGrossMarginPercent(suggestedPriceCents, unitCostCents)
      : null;

  // Algo se perde ao fechar: um campo diferente de como o painel abriu. A
  // troca de aba sozinha não conta, nem a caixa das etiquetas.
  const hasUnsavedData =
    selectedId !== initialProductId ||
    Boolean(codeQuery?.trim()) ||
    typedQuantity !== initialTypedQuantity ||
    Boolean(invoiceNumber.trim()) ||
    supplierId !== null ||
    date !== today ||
    Boolean(reason.trim()) ||
    unitCostText !== null ||
    suggestedPriceText !== null ||
    Boolean(lot.trim()) ||
    Boolean(expiryText.trim());

  // Quem abriu o painel ("Repor", "+ Entrada", F6...), guardado antes de o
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
      // Aberto pelo F6 ou F8, não havia botão em foco; e, depois de gravar,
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

  // Os preços e o fornecedor seguem o produto novo.
  function resetProductDefaults() {
    setUnitCostText(null);
    setSuggestedPriceText(null);
    setSupplierId(null);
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

  function changeOperation(next: StockMovementType) {
    setOperation(next);
    setDirection(getDefaultDirection(next));
    clearErrors('invoiceNumber', 'supplier', 'quantity');
  }

  // Na grade da entrada, "Ajuste / Quebra" e "Inventário Geral" trocam a aba,
  // e a grade dá lugar às naturezas do ajuste: o foco segue para a escolhida,
  // e não se perde com o botão que saiu da tela.
  function chooseOperation(next: StockMovementType) {
    if (OPERATION_TAB[next] === tab) {
      changeOperation(next);
      return;
    }
    flushSync(() => changeOperation(next));
    document.getElementById(operationInputId(next))?.focus();
  }

  function changeDirection(next: StockMovementDirection) {
    setDirection(next);
    clearErrors('quantity');
  }

  function chooseTab(next: StockPanelTab) {
    if (OPERATION_TAB[operation] !== next) {
      changeOperation(TAB_DEFAULT_OPERATION[next]);
    }
  }

  // Setas trocam de aba, como no padrão de abas do WAI-ARIA.
  function handleTabKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next: StockPanelTab =
      e.key === 'Home'
        ? 'entry'
        : e.key === 'End'
          ? 'adjustment'
          : tab === 'entry'
            ? 'adjustment'
            : 'entry';
    chooseTab(next);
    document.getElementById(TAB_IDS[next])?.focus();
  }

  function stepQuantity(step: number) {
    const smallest = operation === 'inventory' ? 0 : 1;
    setTypedQuantity(String(Math.max(smallest, (quantity ?? 0) + step)));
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
      supplierId: effectiveSupplierId,
      date,
      today,
      quantityText,
      unitCostText: unitCostValue,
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
      direction,
      date,
      supplierId: isPurchase ? effectiveSupplierId : null,
      invoiceNumber: isPurchase ? invoiceNumber.trim() : null,
      unitCost: unitCostCents ?? null,
      lot: lot.trim() || null,
      expiresAt: parseExpiry(expiryText) ?? null,
      reason: isPurchase ? null : reason.trim() || null,
    };
    const result = await stock.registerMovement(movement);
    if (result.status === 'error') {
      setFormError(result.message);
      return;
    }
    onSaved(
      { item: result.item, movement, message: SAVED_MESSAGES[operation] },
      printLabels ? [toProductLabel(selected)] : null,
    );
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
  const sense = getMovementDirection(operation, direction);
  const quantitySign = sense === null ? '' : sense === 'out' ? '−' : '+';
  const reasonListId = `stock-movement-reasons-${operation}-${direction ?? ''}`;
  const operationChoices = tab === 'entry' ? OPERATIONS : ADJUSTMENT_NATURES;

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
            Registre entrada por NF-e ou realize ajuste manual de inventário.
          </p>
          <div
            className={styles.tabs}
            role="tablist"
            aria-label="Tipo de movimentação"
          >
            {(['entry', 'adjustment'] as const).map((tabName) => (
              <button
                key={tabName}
                id={TAB_IDS[tabName]}
                type="button"
                role="tab"
                className={styles.tab}
                aria-selected={tab === tabName}
                aria-controls={TABPANEL_ID}
                tabIndex={tab === tabName ? 0 : -1}
                onClick={() => chooseTab(tabName)}
                onKeyDown={handleTabKeyDown}
              >
                {tabName === 'entry' ? <IconPlusCircle /> : <IconSwap />}
                {tabName === 'entry'
                  ? 'Entrada por NF/Compra'
                  : 'Ajuste Manual / Balanço'}
              </button>
            ))}
          </div>
        </header>

        <form
          ref={formRef}
          className={styles.form}
          onSubmit={handleSubmit}
          noValidate
        >
          <div
            id={TABPANEL_ID}
            role="tabpanel"
            aria-labelledby={TAB_IDS[tab]}
            className={styles.body}
          >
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
                Código de Barras (EAN) ou SKU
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
                      <span className={styles.productSku}>
                        {formatSku(selected.extras.sku)}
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
                  {tab === 'entry'
                    ? 'Tipo de Operação'
                    : 'Natureza da Operação / Tipo de Ajuste'}
                </legend>
                <div
                  className={
                    tab === 'entry' ? styles.operationGrid : styles.natureGrid
                  }
                >
                  {operationChoices.map((option) => {
                    const OperationIcon =
                      tab === 'entry'
                        ? OPERATION_ICONS[option]
                        : NATURE_ICONS[option];
                    const rule =
                      tab === 'adjustment' ? NATURE_DESCRIPTIONS[option] : null;
                    const ruleId = `${operationInputId(option)}-rule`;
                    return (
                      <label key={option} className={styles.operation}>
                        <input
                          id={operationInputId(option)}
                          type="radio"
                          name="stock-movement-operation"
                          value={option}
                          checked={operation === option}
                          onChange={() => chooseOperation(option)}
                          className={styles.operationInput}
                          aria-describedby={rule ? ruleId : undefined}
                        />
                        {rule ? (
                          <span
                            className={`${styles.operationTile} ${styles.natureTile}`}
                          >
                            <span className={styles.natureName}>
                              <OperationIcon />
                              {NATURE_LABELS[option]}
                            </span>
                            {/* Lida como descrição do rádio, e não como
                                parte do nome dele. */}
                            <span
                              id={ruleId}
                              className={styles.natureRule}
                              aria-hidden="true"
                            >
                              {rule}
                            </span>
                          </span>
                        ) : (
                          <span className={styles.operationTile}>
                            <OperationIcon />
                            {OPERATION_LABELS[option]}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {isDirectedOperation(operation) && (
                <fieldset className={styles.directionGroup}>
                  <legend className={`${styles.label} ${styles.legend}`}>
                    {DIRECTION_CHOICES[operation].legend}
                  </legend>
                  <div className={styles.directionOptions}>
                    {DIRECTION_CHOICES[operation].options.map((option) => (
                      <label key={option.value} className={styles.direction}>
                        <input
                          type="radio"
                          name="stock-movement-direction"
                          value={option.value}
                          checked={direction === option.value}
                          onChange={() => changeDirection(option.value)}
                          className={styles.operationInput}
                        />
                        <span className={styles.directionTile}>
                          {option.label}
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
                      NF-e / Fornecedor
                    </legend>
                    <div
                      className={`${styles.invoiceBox}${
                        fieldErrors.invoiceNumber || fieldErrors.supplier
                          ? ` ${styles.invalid}`
                          : ''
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
                        placeholder="004812"
                        aria-label="Número da NF-e"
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
                      <select
                        id={FIELD_IDS.supplier}
                        className={styles.supplierSelect}
                        aria-label="Fornecedor"
                        value={effectiveSupplierId}
                        onChange={(e) => {
                          setSupplierId(e.target.value);
                          clearErrors('supplier');
                        }}
                        {...errorAttributes('supplier')}
                      >
                        <option value="">Fornecedor</option>
                        {stock.suppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>
                            {supplier.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <FieldError field="invoiceNumber" errors={fieldErrors} />
                    <FieldError field="supplier" errors={fieldErrors} />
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
                      {getReasonSuggestions(operation, direction).map(
                        (suggestion) => (
                          <option key={suggestion} value={suggestion} />
                        ),
                      )}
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

              <div className={styles.row}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor={FIELD_IDS.unitCost}>
                    Custo Unitário
                  </label>
                  <div
                    className={`${styles.moneyBox}${
                      fieldErrors.unitCost ? ` ${styles.invalid}` : ''
                    }`}
                  >
                    <span className={styles.moneyPrefix}>R$</span>
                    <input
                      id={FIELD_IDS.unitCost}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      className={styles.moneyInput}
                      placeholder="0,00"
                      value={unitCostValue}
                      onChange={(e) => {
                        setUnitCostText(e.target.value);
                        clearErrors('unitCost');
                      }}
                      {...errorAttributes('unitCost')}
                    />
                  </div>
                  <FieldError field="unitCost" errors={fieldErrors} />
                </div>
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
              </div>

              <hr className={styles.divider} />

              <div className={styles.row}>
                <div className={styles.field}>
                  <label
                    className={styles.label}
                    htmlFor="stock-movement-suggested-price"
                  >
                    Preço de Venda Sugerido
                  </label>
                  <div className={styles.moneyBox}>
                    <span className={styles.moneyPrefix}>R$</span>
                    <input
                      id="stock-movement-suggested-price"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      className={styles.moneyInput}
                      placeholder="0,00"
                      aria-describedby="stock-movement-suggested-price-hint"
                      value={suggestedPriceValue}
                      onChange={(e) => setSuggestedPriceText(e.target.value)}
                    />
                  </div>
                  <p
                    id="stock-movement-suggested-price-hint"
                    className={styles.fieldHint}
                  >
                    Só para a margem: o preço do produto não muda aqui.
                  </p>
                </div>
                <p className={styles.margin}>
                  <span>Margem Bruta:</span>
                  <strong
                    className={
                      margin !== null && margin < 0 ? styles.negative : ''
                    }
                  >
                    {margin !== null ? formatPercent(margin) : '—'}
                  </strong>
                </p>
              </div>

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
            <label className={styles.printOption}>
              <input
                type="checkbox"
                checked={printLabels}
                onChange={(e) => setPrintLabels(e.target.checked)}
              />
              Imprimir etiquetas térmicas de gôndola/balcão após salvar
            </label>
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
                {stock.saving ? 'Salvando...' : CONFIRM_LABELS[tab]}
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
