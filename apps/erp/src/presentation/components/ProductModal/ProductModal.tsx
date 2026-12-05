import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BARCODE_TAKEN_MESSAGE,
  type ProductSaveResult,
  type RejectableField,
} from '../../../application/product/productSaveError.js';
import { useCreateProduct } from '../../../application/product/useCreateProduct.js';
import { useUpdateProduct } from '../../../application/product/useUpdateProduct.js';
import type { Product } from '../../../domain/product/product.types.js';
import { isValidGtin } from '../../../domain/product/gtin.js';
import { formatCode } from '../../../domain/product/productCodes.js';
import { regularPrices } from '../../../domain/product/promotion.js';
import {
  BRAND_MAX_LENGTH,
  COLLECTION_MAX_LENGTH,
  HIGHLIGHT_MAX_LENGTH,
  HIGHLIGHTS_MAX_ITEMS,
  PRODUCT_IMAGES_MAX_TOTAL,
  VARIANT_MAX_LENGTH,
} from '../../../domain/product/productLimits.js';
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner.js';
import { isTypingTarget } from '../../hooks/keyboardContext.js';
import { CategoryField } from './CategoryField.js';
import { SubcategoryField } from './SubcategoryField.js';
import { CountedTextField } from './CountedTextField.js';
import { ExtraPhotos } from './ExtraPhotos.js';
import { PromotionFields } from './PromotionFields.js';
import { HighlightsField } from './HighlightsField.js';
import { highlightInputId } from './highlightInputId.js';
import { SupplierField } from './SupplierField.js';
import { DiscardConfirmDialog } from './DiscardConfirmDialog.js';
import { keepTabInside } from './keepTabInside.js';
import {
  buildProductChanges,
  cleanHighlights,
  sameHighlights,
  toProductFormText,
} from './productEdit.js';
import {
  PRODUCT_FORM_FIELDS,
  validateProductField,
  validateProductForm,
  type ProductFormErrors,
  type ProductFormField,
  type ProductFormValues,
} from './productFormValidation.js';
import {
  prepareProductImage,
  ProductImageError,
  UNREADABLE_IMAGE_MESSAGE,
} from './productImage.js';
import { PricingFields } from '../PricingFields/PricingFields.js';
import {
  getPricingFieldIds,
  PRICING_FIELDS,
  toPricingValues,
  validatePricing,
  type PricingSource,
  type PricingState,
} from '../PricingFields/pricingForm.js';
import { usePricing } from '../PricingFields/usePricing.js';
import styles from './ProductModal.module.css';

interface ProductModalProps {
  // Com um produto, o formulário edita esse produto; sem ele, cadastra um
  // novo.
  product?: Product;
  onClose: () => void;
  onSuccess: () => void;
  // Chamado, antes do onClose, ao fechar a edição de um produto que o
  // servidor diz não existir mais: a página recarrega a lista sem ele.
  onProductGone?: () => void;
  // Código já lido no cadastro (o "Cadastrar com este código" da lista):
  // o campo de código de barras abre com ele.
  initialBarcode?: string;
  // Produtos já carregados pela página: com eles, o formulário avisa na hora
  // que o código de barras é de outro produto, sem esperar o 409 do envio.
  existingProducts?: readonly Product[];
  // "Abrir produto" do aviso de código repetido. Quem abre é a página, que
  // fecha este formulário e abre a edição do outro.
  onOpenProduct?: (product: Product) => void;
  // Uma foto adicional entrou ou saiu (elas são salvas na hora, sem esperar
  // o "Salvar alterações"): a página recarrega a lista.
  onPhotosChange?: () => void;
  // A promoção foi gravada ou encerrada (também na hora, pelo bloco
  // Promoção): a página recarrega a lista.
  onPromotionChange?: () => void;
}

// Ids dos campos de preço, que o bloco de precificação desenha.
const PRICING_FIELD_IDS = getPricingFieldIds('product');

// Os campos de texto simples do formulário; a foto e os preços têm o seu fluxo.
type TextField = Exclude<
  keyof ProductFormValues,
  'image' | 'pricing' | 'highlights'
>;

// Elemento que recebe o foco quando o campo tem erro. A imagem não tem campo
// visível: o foco vai para "Escolher da galeria", que aparece em qualquer
// tela ("Tirar foto" some no computador).
const FIELD_FOCUS_IDS: Record<ProductFormField, string> = {
  image: 'product-image-gallery-button',
  name: 'product-name',
  category: 'product-category',
  brand: 'product-brand',
  variant: 'product-variant',
  ...PRICING_FIELD_IDS,
  stockQuantity: 'product-stock-quantity',
  minStock: 'product-min-stock',
  barcode: 'product-barcode',
  collection: 'product-collection',
  highlights: highlightInputId(0),
  isFeatured: 'product-featured',
};

// Ordem em que o foco procura o próximo campo vazio depois de uma leitura.
// A foto fica de fora: ela não é um campo de texto.
const FIELDS_AFTER_SCAN = [
  'name',
  'category',
  'basePrice',
  'costPrice',
  'description',
] as const;
const DESCRIPTION_ID = 'product-description';
// Id do aviso de destaque fora do catálogo, que a chave cita no
// aria-describedby.
const FEATURED_WARNING_ID = 'product-featured-warning';

export const SCAN_UNRECOGNIZED_MESSAGE =
  'Código não reconhecido. Leia de novo ou digite';

// Id do aviso de código repetido, que o campo cita no aria-describedby.
const BARCODE_OWNER_ID = 'product-barcode-owner';

// Aviso no campo quando o servidor recusa a marca ou o detalhe (o limite dele
// mudou, por exemplo): o 400 cita o campo pelo nome da API.
const REJECTED_FIELD_MESSAGES: Record<RejectableField, string> = {
  brand: `O servidor não aceitou a marca. Use até ${BRAND_MAX_LENGTH} caracteres.`,
  variant: `O servidor não aceitou o detalhe. Use até ${VARIANT_MAX_LENGTH} caracteres.`,
  collection: `O servidor não aceitou a coleção. Use até ${COLLECTION_MAX_LENGTH} caracteres.`,
  highlights: `O servidor não aceitou as características. Use até ${HIGHLIGHTS_MAX_ITEMS}, com até ${HIGHLIGHT_MAX_LENGTH} caracteres cada.`,
  isFeatured:
    'O servidor não aceitou o destaque na vitrine. Ligue ou desligue a chave e salve de novo.',
};

// Id da mensagem de erro de cada campo, que o campo cita no
// aria-describedby para o leitor de tela ler o erro junto com ele.
function errorIdOf(field: ProductFormField): string {
  return `product-${field}-error`;
}

function FieldError({
  field,
  message,
}: {
  field: ProductFormField;
  message?: string;
}) {
  if (!message) return null;
  return (
    <span id={errorIdOf(field)} className={styles.fieldError}>
      {message}
    </span>
  );
}

// O que a região de status diz sobre a foto. A recusa não entra aqui: ela
// vai pelo alerta do campo.
type ImageStatus = 'idle' | 'preparing' | 'ready';
const IMAGE_STATUS_TEXT: Record<ImageStatus, string> = {
  idle: '',
  preparing: 'Preparando a foto...',
  ready: 'Foto pronta.',
};

export function ProductModal({
  product,
  onClose,
  onSuccess,
  onProductGone,
  initialBarcode,
  existingProducts,
  onOpenProduct,
  onPhotosChange,
  onPromotionChange,
}: ProductModalProps) {
  const isEditing = product !== undefined;
  const creation = useCreateProduct();
  const edition = useUpdateProduct();
  const { loading, error } = isEditing ? edition : creation;
  // Excluído no servidor durante a edição: não há mais o que salvar.
  const productGone = edition.notFound;
  const dialogRef = useRef<HTMLDivElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);
  const barcodeRef = useRef<HTMLInputElement>(null);

  // O que os campos mostram ao abrir: vazios no cadastro, os dados do
  // produto na edição. Também é a referência para saber se algo mudou.
  const [initial] = useState(() => {
    const text = toProductFormText(product);
    return !product && initialBarcode
      ? { ...text, barcode: initialBarcode }
      : text;
  });
  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState(initial.category);
  // A subcategoria vale só para a categoria em que foi escolhida: trocar a
  // categoria a tira, e voltar para ela (como ao desistir de criar uma
  // categoria nova) a traz de volta.
  const [subcategoryChoice, setSubcategoryChoice] = useState({
    category: initial.category,
    id: initial.subcategoryId,
  });
  const subcategoryId =
    subcategoryChoice.category === category ? subcategoryChoice.id : '';
  const [brand, setBrand] = useState(initial.brand);
  const [variant, setVariant] = useState(initial.variant);
  const [collection, setCollection] = useState(initial.collection);
  const [highlights, setHighlights] = useState(initial.highlights);
  // Só no cadastro: o saldo de um produto existente muda pela tela de Estoque.
  const [stockQuantity, setStockQuantity] = useState('');
  const [minStock, setMinStock] = useState(initial.minStock);
  const [barcode, setBarcode] = useState(initial.barcode);
  const [description, setDescription] = useState(initial.description);
  const [supplierId, setSupplierId] = useState(initial.supplierId);
  const [isActiveInCatalog, setIsActiveInCatalog] = useState(
    initial.isActiveInCatalog,
  );
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  // Só a foto escolhida agora. Na edição, sem foto nova, fica a atual.
  const [image, setImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageStatus, setImageStatus] = useState<ImageStatus>('idle');
  const preparingImage = imageStatus === 'preparing';
  const [fieldErrors, setFieldErrors] = useState<ProductFormErrors>({});
  // O que o bloco de precificação abre mostrando: o produto, na edição, com
  // o preço normal (em promoção, o backend manda o promocional em basePrice).
  const [pricingSource] = useState<PricingSource | undefined>(() =>
    product
      ? {
          costPrice: product.costPrice,
          basePrice: regularPrices(product).basePrice,
          pixDiscountPercent: product.pixDiscountPercent,
        }
      : undefined,
  );
  const pricing = usePricing({
    source: pricingSource,
    sourceKey: product?.id ?? 'new',
    onChange: clearPricingErrors,
  });
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  // O produto do aviso de código repetido que a pessoa pediu para abrir:
  // com ele, "Descartar" abre a edição dele em vez de só fechar.
  const [productToOpen, setProductToOpen] = useState<Product | null>(null);
  // O que a última leitura do leitor deu, para o leitor de tela: o foco
  // pode ter ficado em outro campo, longe do código.
  const [scanStatus, setScanStatus] = useState('');
  // URL da prévia atual, para liberá-la ao trocar de foto ou ao fechar.
  const previewUrlRef = useRef<string | null>(null);
  // Conta as fotos escolhidas: se outra chega enquanto a anterior ainda é
  // preparada, o resultado da anterior é descartado.
  const imageRequestRef = useRef(0);
  // Onde estava o foco quando a pergunta de descarte abriu, para voltar
  // para lá se a pessoa continuar editando.
  const focusBeforeDiscardRef = useRef<HTMLElement | null>(null);

  const values: ProductFormValues = {
    image,
    name,
    category,
    brand,
    variant,
    collection,
    highlights,
    pricing: pricing.state,
    stockQuantity,
    minStock,
    barcode,
  };
  // Outro produto já tem o código de barras do campo (pela lista que a
  // página carregou). Na edição, o próprio produto não conta.
  const typedBarcode = barcode.trim();
  const barcodeOwner = typedBarcode
    ? existingProducts?.find(
        (other) => other.barcode === typedBarcode && other.id !== product?.id,
      )
    : undefined;

  const featuredHiddenFromCatalog = isFeatured && !isActiveInCatalog;

  // Algo se perde ao fechar: um campo diferente de como abriu (preenchido,
  // no cadastro; alterado, na edição) ou uma foto, mesmo que ainda em
  // preparo.
  const hasUnsavedData = Boolean(
    name.trim() !== initial.name.trim() ||
    category !== initial.category ||
    subcategoryId !== initial.subcategoryId ||
    brand.trim() !== initial.brand.trim() ||
    variant.trim() !== initial.variant.trim() ||
    collection.trim() !== initial.collection.trim() ||
    !sameHighlights(
      cleanHighlights(highlights),
      cleanHighlights(initial.highlights),
    ) ||
    pricing.edited ||
    stockQuantity.trim() !== '' ||
    minStock.trim() !== initial.minStock ||
    barcode.trim() !== initial.barcode ||
    description.trim() !== initial.description.trim() ||
    isActiveInCatalog !== initial.isActiveInCatalog ||
    isFeatured !== initial.isFeatured ||
    supplierId !== initial.supplierId ||
    image ||
    preparingImage,
  );

  // Quem abriu o formulário (o botão "Novo Produto" ou o "Editar" da
  // linha), guardado na primeira renderização, antes de o foco ir para o
  // diálogo. Guardado no efeito, o StrictMode do `pnpm dev`, que roda o
  // efeito duas vezes, guardaria o próprio diálogo na segunda.
  const [trigger] = useState(() => document.activeElement);

  // Ao abrir, o foco vai para o diálogo e não para um campo, para o teclado
  // do celular não cobrir o formulário logo de cara. Ao fechar, ele volta
  // para quem abriu, a não ser que a página já o tenha levado para outro
  // lugar: o "Editar" de um produto excluído sai da lista junto com ele.
  useEffect(() => {
    dialogRef.current?.focus();
    return () => {
      const focusWasLost =
        !document.activeElement || document.activeElement === document.body;
      if (focusWasLost && trigger instanceof HTMLElement) trigger.focus();
    };
  }, [trigger]);

  // Esc, clique fora, "✕" e "Cancelar" passam por aqui. Com dados
  // preenchidos, um Esc ou um toque fora sem querer apagaria tudo, inclusive
  // a foto: antes de fechar, a pessoa confirma. Durante o envio não fecha:
  // o cadastro chegaria ao servidor mesmo depois de "descartado".
  const requestClose = useCallback(() => {
    if (loading) return;
    // Com o produto excluído, as alterações não têm onde ser salvas: fecha
    // sem perguntar, e a lista recarrega.
    if (productGone) {
      onProductGone?.();
      onClose();
      return;
    }
    if (!hasUnsavedData) {
      onClose();
      return;
    }
    askToDiscard(null);
  }, [loading, productGone, hasUnsavedData, onClose, onProductGone]);

  // Abre a pergunta de descarte guardando onde estava o foco. Com um
  // produto, "Descartar" abre a edição dele; sem, fecha o formulário.
  function askToDiscard(target: Product | null) {
    const active = document.activeElement;
    focusBeforeDiscardRef.current =
      active instanceof HTMLElement && dialogRef.current?.contains(active)
        ? active
        : dialogRef.current;
    setProductToOpen(target);
    setConfirmingDiscard(true);
  }

  function keepEditing() {
    setConfirmingDiscard(false);
    setProductToOpen(null);
  }

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Com a pergunta aberta, o Esc fica com a opção que não perde nada.
      if (confirmingDiscard) {
        setConfirmingDiscard(false);
        setProductToOpen(null);
      } else requestClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [confirmingDiscard, requestClose]);

  // Ao continuar editando, o foco volta para onde estava. Roda depois da
  // renderização porque, com a pergunta aberta, o formulário fica inerte e
  // não aceita o foco.
  useEffect(() => {
    if (confirmingDiscard) return;
    focusBeforeDiscardRef.current?.focus();
    focusBeforeDiscardRef.current = null;
  }, [confirmingDiscard]);

  // Ao fechar, libera a prévia e descarta uma foto ainda em preparo.
  useEffect(() => {
    return () => {
      imageRequestRef.current += 1;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  // O erro do backend fica no fim do formulário; no celular, com a tela
  // rolada para cima, ele apareceria fora da vista.
  useEffect(() => {
    if (error) formErrorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);

  // Cada prévia ocupa memória até ser liberada, e uma foto de celular pesa
  // vários MB: a anterior sai assim que outra entra.
  function showPreview(file: File | null) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = file ? URL.createObjectURL(file) : null;
    setImagePreviewUrl(previewUrlRef.current);
  }

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    // Limpa o campo para que escolher de novo a mesma foto avise de novo.
    input.value = '';
    if (!file) return;

    const request = ++imageRequestRef.current;
    setImageStatus('preparing');
    try {
      const prepared = await prepareProductImage(file);
      if (request !== imageRequestRef.current) return;
      setImage(prepared);
      showPreview(prepared);
      setFieldErrors((prev) => ({ ...prev, image: undefined }));
      setImageStatus('ready');
    } catch (err) {
      if (request !== imageRequestRef.current) return;
      // A foto recusada não fica como escolhida: a prévia some e o aviso
      // diz o que fazer, antes de qualquer envio.
      setImage(null);
      showPreview(null);
      setFieldErrors((prev) => ({
        ...prev,
        image:
          err instanceof ProductImageError
            ? err.message
            : UNREADABLE_IMAGE_MESSAGE,
      }));
      setImageStatus('idle');
    }
  }

  // Depois de um envio recusado, a mensagem de um campo de preço some assim
  // que o bloco passa a valer, como nos outros campos.
  function clearPricingErrors(next: PricingState) {
    const remaining = validatePricing(next);
    setFieldErrors((prev) => {
      const fixed = PRICING_FIELDS.filter(
        (field) => prev[field] && !remaining[field],
      );
      if (fixed.length === 0) return prev;
      const copy = { ...prev };
      for (const field of fixed) copy[field] = undefined;
      return copy;
    });
  }

  // Depois de um envio recusado, a mensagem de um campo some assim que o
  // valor passa a valer. Um valor ainda errado não troca a mensagem a cada
  // tecla: ela só é refeita no próximo envio.
  function changeField<F extends TextField>(
    field: F,
    value: ProductFormValues[F],
    setValue: (value: ProductFormValues[F]) => void,
  ) {
    setValue(value);
    if (
      fieldErrors[field] &&
      !validateProductField(field, { ...values, [field]: value })
    ) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  // Marca de erro dos campos com aria-describedby apontando para a mensagem.
  function errorAttributes(field: ProductFormField) {
    return fieldErrors[field]
      ? { 'aria-invalid': true, 'aria-describedby': errorIdOf(field) }
      : {};
  }

  // Primeiro campo vazio na ordem da tela, depois de uma leitura que deu
  // certo. Com tudo preenchido, o foco fica no código.
  function focusNextEmptyField() {
    const fieldValues = {
      name,
      category,
      basePrice: pricing.resolved.priceText,
      costPrice: pricing.state.costText,
      description,
    };
    const next = FIELDS_AFTER_SCAN.find((field) => !fieldValues[field].trim());
    const id =
      next === 'description'
        ? DESCRIPTION_ID
        : FIELD_FOCUS_IDS[next ?? 'barcode'];
    document.getElementById(id)?.focus();
  }

  // A leitura do leitor, com o foco em qualquer ponto do formulário: o
  // código vai para o campo de código de barras e os outros campos ficam
  // como estavam (o hook desfaz os dígitos que caíram no campo em foco). Com
  // o foco em outro campo, ele fica lá: a pessoa estava preenchendo aquele.
  function handleScan(code: string) {
    if (loading || productGone) return;
    const active = document.activeElement;
    const focusInOtherField =
      isTypingTarget(active) &&
      active instanceof HTMLElement &&
      active.id !== FIELD_FOCUS_IDS.barcode;

    // Leitura falha (riscos, etiqueta amassada): a mesma regra do backend.
    // O código lido fica no campo, selecionado, para ler de novo ou corrigir.
    if (!isValidGtin(code)) {
      flushSync(() => {
        setBarcode(code);
        setFieldErrors((prev) => ({
          ...prev,
          barcode: SCAN_UNRECOGNIZED_MESSAGE,
        }));
      });
      setScanStatus(SCAN_UNRECOGNIZED_MESSAGE);
      if (!focusInOtherField) {
        const field = document.getElementById(FIELD_FOCUS_IDS.barcode);
        if (field instanceof HTMLInputElement) {
          field.focus();
          field.select();
        }
      }
      return;
    }

    setBarcode(code);
    setFieldErrors((prev) => ({ ...prev, barcode: undefined }));
    const owner = existingProducts?.find(
      (other) => other.barcode === code && other.id !== product?.id,
    );
    if (owner) {
      setScanStatus(`O código ${code} já é do produto ${owner.name}.`);
      return;
    }
    setScanStatus(`Código ${code} lido.`);
    if (!focusInOtherField) focusNextEmptyField();
  }

  useBarcodeScanner({
    onScan: handleScan,
    scope: dialogRef,
    codeField: barcodeRef,
    enabled: !confirmingDiscard,
  });

  // "Abrir produto": o que foi preenchido aqui se perde, então a pessoa
  // confirma antes, como ao fechar.
  function openBarcodeOwner(owner: Product) {
    if (!onOpenProduct || loading) return;
    if (hasUnsavedData) askToDiscard(owner);
    else onOpenProduct(owner);
  }

  function clearBarcode() {
    setBarcode('');
    setFieldErrors((prev) => ({ ...prev, barcode: undefined }));
    setScanStatus('Código removido.');
    document.getElementById(FIELD_FOCUS_IDS.barcode)?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (preparingImage || productGone) return;
    const errors = validateProductForm(values, { requireImage: !isEditing });
    // O código de outro produto não segue: o backend recusaria com 409.
    if (barcodeOwner && !errors.barcode) {
      errors.barcode = `Este código já é do produto ${barcodeOwner.name}.`;
    }
    // O campo precisa já estar marcado como inválido, e ligado à mensagem,
    // quando o foco chegar nele; senão o leitor de tela o lê sem o erro.
    flushSync(() => setFieldErrors(errors));
    // Com o formulário rolado (celular), o erro pode estar fora da tela: o
    // foco leva o usuário até o primeiro campo errado e a tela rola junto.
    const firstInvalid = PRODUCT_FORM_FIELDS.find((field) => errors[field]);
    if (firstInvalid) {
      document.getElementById(FIELD_FOCUS_IDS[firstInvalid])?.focus();
      return;
    }

    const prices = toPricingValues(pricing.state);
    if (!category || !prices) return;

    let result: ProductSaveResult;
    if (product) {
      const changes = buildProductChanges(product, {
        name: name.trim(),
        category,
        subcategoryId,
        brand: brand.trim(),
        variant: variant.trim(),
        collection: collection.trim(),
        highlights: cleanHighlights(highlights),
        basePrice: prices.basePrice,
        pixDiscountPercent: prices.pixDiscountPercent,
        costPrice: prices.costPrice,
        minStock: minStock.trim() ? Number(minStock) : 0,
        barcode: barcode.trim(),
        description: description.trim(),
        isActiveInCatalog,
        isFeatured,
        supplierId,
        image,
      });
      // Sem nada alterado, salvar é o mesmo que fechar.
      if (Object.keys(changes).length === 0) {
        onClose();
        return;
      }
      result = await edition.update(product.id, changes);
    } else {
      if (!image) return;
      result = await creation.create({
        name: name.trim(),
        category,
        subcategoryId: subcategoryId || undefined,
        brand: brand.trim() || undefined,
        variant: variant.trim() || undefined,
        collection: collection.trim() || undefined,
        highlights: cleanHighlights(highlights).length
          ? cleanHighlights(highlights)
          : undefined,
        basePrice: prices.basePrice,
        pixDiscountPercent: prices.pixDiscountPercent || undefined,
        costPrice: prices.costPrice || undefined,
        stockQuantity: stockQuantity.trim() ? Number(stockQuantity) : undefined,
        minStock: minStock.trim() ? Number(minStock) : undefined,
        barcode: barcode.trim() || undefined,
        description: description.trim() || undefined,
        isFeatured: isFeatured || undefined,
        supplierId: supplierId || undefined,
        image,
      });
    }

    if (result === 'saved') {
      onSuccess();
      onClose();
      return;
    }
    // Outro produto ganhou o código depois que a lista carregou (ou em
    // outra aba): o aviso fica no campo, e o resto do formulário continua
    // preenchido para salvar com outro código.
    if (result === 'barcode-taken') {
      flushSync(() =>
        setFieldErrors((prev) => ({ ...prev, barcode: BARCODE_TAKEN_MESSAGE })),
      );
      document.getElementById(FIELD_FOCUS_IDS.barcode)?.focus();
      return;
    }
    // Marca, detalhe, coleção, características ou destaque recusados pelo
    // servidor: o aviso fica em cada campo, e o foco vai para o primeiro.
    if (typeof result === 'object') {
      const { rejectedFields } = result;
      flushSync(() =>
        setFieldErrors((prev) => {
          const next = { ...prev };
          for (const field of rejectedFields) {
            next[field] = REJECTED_FIELD_MESSAGES[field];
          }
          return next;
        }),
      );
      document.getElementById(FIELD_FOCUS_IDS[rejectedFields[0]])?.focus();
    }
  }

  return (
    <div
      className={styles.overlay}
      onClick={(e) => e.target === e.currentTarget && requestClose()}
    >
      {/* Inerte enquanto a pergunta de descarte está aberta: o teclado e o
          leitor de tela ficam só nela. */}
      <div
        ref={dialogRef}
        onKeyDown={(e) => keepTabInside(e, e.currentTarget)}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        inert={confirmingDiscard}
      >
        {/* Header */}
        <div className={styles.modalHeader}>
          <div className={styles.modalHeading}>
            <h2 className={styles.modalTitle} id="modal-title">
              {isEditing ? 'Editar produto' : 'Novo Produto'}
            </h2>
            {/* O código é gerado pelo backend no cadastro e não muda: aqui
                ele só aparece, para conferir com a etiqueta. */}
            {product && (
              <span className={styles.modalCode}>
                Código {formatCode(product.code)}
              </span>
            )}
          </div>
          <button
            className={styles.closeBtn}
            onClick={requestClose}
            aria-label="Fechar"
            disabled={loading}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <form
          className={styles.modalBody}
          onSubmit={handleSubmit}
          id="product-form"
        >
          {/* Upload de imagem */}
          <div className={styles.imageUpload}>
            <div
              className={styles.imagePreview}
              onClick={() => galleryInputRef.current?.click()}
            >
              {imagePreviewUrl ? (
                <img src={imagePreviewUrl} alt="Prévia da foto do produto" />
              ) : product ? (
                <img src={product.imageUrl} alt="Foto atual do produto" />
              ) : (
                <span className={styles.imagePreviewIcon}>
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  foto
                </span>
              )}
            </div>
            <div className={styles.imageInfo}>
              <span className={styles.imageLabel}>Foto do produto</span>
              <span className={styles.imageHint}>
                JPG, PNG ou WEBP · fotos grandes são reduzidas
              </span>
              {isEditing && (
                <span className={styles.imageHint}>
                  Opcional: sem foto nova, fica a atual.
                </span>
              )}
              {/* A região fica sempre na página e só o texto muda: leitores
                  de tela (o VoiceOver do iPhone, sobretudo) costumam calar
                  uma região que já entra preenchida ou que some. */}
              <span
                className={`${styles.imageHint} ${styles.imageStatus}`}
                role="status"
              >
                {IMAGE_STATUS_TEXT[imageStatus]}
              </span>
              {/* A foto é conferida assim que escolhida, sem esperar o envio:
                  o alerta avisa o leitor de tela na hora. */}
              {fieldErrors.image && (
                <span
                  id={errorIdOf('image')}
                  role="alert"
                  className={styles.fieldError}
                >
                  {fieldErrors.image}
                </span>
              )}
              <div className={styles.imageActions}>
                <button
                  type="button"
                  className={`${styles.imageBrowseBtn} ${styles.cameraBtn}`}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  Tirar foto
                </button>
                {/* Botão não aceita aria-invalid: só o aria-describedby,
                    para o erro ser lido quando o foco chega aqui. */}
                <button
                  id={FIELD_FOCUS_IDS.image}
                  type="button"
                  className={styles.imageBrowseBtn}
                  aria-describedby={
                    fieldErrors.image ? errorIdOf('image') : undefined
                  }
                  onClick={() => galleryInputRef.current?.click()}
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  Escolher da galeria
                </button>
              </div>
              {/* image/* e não só os formatos do backend: o que o navegador
                  conseguir abrir é convertido para JPEG antes do envio. O
                  capture abre direto a câmera traseira no celular. */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className={styles.fileInput}
                onChange={handleImageChange}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                className={styles.fileInput}
                onChange={handleImageChange}
              />
            </div>
          </div>

          {/* Fotos adicionais: só na edição, porque cada uma é salva na hora
              e precisa do produto já cadastrado. */}
          {product ? (
            <ExtraPhotos product={product} onChange={onPhotosChange} />
          ) : (
            <p className={styles.fieldHint}>
              Mais fotos: depois de salvar, abra o produto em Editar para
              adicionar até {PRODUCT_IMAGES_MAX_TOTAL - 1} fotos além da
              principal.
            </p>
          )}

          {/* Nome + Categoria */}
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-name">
                Nome <span className={styles.required}>*</span>
              </label>
              <input
                id="product-name"
                type="text"
                className={`${styles.input}${fieldErrors.name ? ` ${styles.error}` : ''}`}
                placeholder="Ex: Caixa de Som Portátil"
                maxLength={150}
                value={name}
                onChange={(e) => changeField('name', e.target.value, setName)}
                {...errorAttributes('name')}
              />
              <FieldError field="name" message={fieldErrors.name} />
            </div>

            <CategoryField
              id={FIELD_FOCUS_IDS.category}
              value={category}
              onChange={(value) => changeField('category', value, setCategory)}
              error={fieldErrors.category}
              errorId={errorIdOf('category')}
            />
          </div>

          <SubcategoryField
            id="product-subcategory"
            category={category}
            value={subcategoryId}
            currentName={product?.subcategory}
            onChange={(id) => setSubcategoryChoice({ category, id })}
          />
          {/* Marca e detalhe: opcionais, aparecem embaixo do nome na lista
              de Produtos & Preços. */}
          <div className={styles.row}>
            <CountedTextField
              id={FIELD_FOCUS_IDS.brand}
              label="Marca"
              value={brand}
              onChange={(value) => changeField('brand', value, setBrand)}
              maxLength={BRAND_MAX_LENGTH}
              placeholder="Ex: PowerMax"
              hint="Opcional"
              error={fieldErrors.brand}
              errorId={errorIdOf('brand')}
            />
            <CountedTextField
              id={FIELD_FOCUS_IDS.variant}
              label="Detalhe"
              value={variant}
              onChange={(value) => changeField('variant', value, setVariant)}
              maxLength={VARIANT_MAX_LENGTH}
              placeholder="Ex: Longa Duração"
              hint="Opcional — variação, tamanho ou modelo"
              error={fieldErrors.variant}
              errorId={errorIdOf('variant')}
            />
          </div>

          {/* Preços: o cadastro guarda o custo, o preço base (o do cartão) e o
              desconto do Pix; o preço Pix, o markup e os lucros são
              calculados. */}
          <PricingFields
            pricing={pricing}
            errors={fieldErrors}
            idPrefix="product"
            costLabel="Preço de custo"
            costHint="Opcional — não aparece no catálogo"
          />

          {/* Promoção (#244): só na edição, porque é salva na hora e precisa
              do produto já cadastrado, como as fotos adicionais. */}
          {product ? (
            <PromotionFields product={product} onChange={onPromotionChange} />
          ) : (
            <p className={styles.fieldHint}>
              Promoção: depois de salvar, abra o produto em Editar para criar
              uma promoção com período.
            </p>
          )}

          <div className={styles.row}>
            {(
              [
                {
                  field: 'stockQuantity',
                  id: 'product-stock-quantity',
                  label: 'Quantidade inicial em estoque',
                  hint: 'Opcional — entra no histórico como estoque inicial',
                  value: stockQuantity,
                  setValue: setStockQuantity,
                },
                {
                  field: 'minStock',
                  id: 'product-min-stock',
                  label: 'Estoque mínimo',
                  hint: isEditing
                    ? 'Abaixo dele o produto fica com estoque baixo'
                    : 'Opcional — abaixo dele o produto fica com estoque baixo',
                  value: minStock,
                  setValue: setMinStock,
                },
              ] as const
            )
              // O saldo só se define no cadastro; depois, por movimentação.
              .filter(({ field }) => !(isEditing && field === 'stockQuantity'))
              .map(({ field, id, label, hint, value, setValue }) => (
                <div
                  key={field}
                  className={`${styles.field}${isEditing ? ` ${styles.fullWidth}` : ''}`}
                >
                  <label className={styles.label} htmlFor={id}>
                    {label}
                  </label>
                  <input
                    id={id}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className={`${styles.input}${fieldErrors[field] ? ` ${styles.error}` : ''}`}
                    placeholder="0"
                    value={value}
                    onChange={(e) =>
                      changeField(
                        field,
                        e.target.value.replace(/\D/g, ''),
                        setValue,
                      )
                    }
                    aria-describedby={`${id}-hint`}
                    {...errorAttributes(field)}
                  />
                  {fieldErrors[field] ? (
                    <FieldError field={field} message={fieldErrors[field]} />
                  ) : (
                    <span id={`${id}-hint`} className={styles.fieldHint}>
                      {hint}
                    </span>
                  )}
                </div>
              ))}
          </div>

          <div className={styles.row}>
            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label className={styles.label} htmlFor="product-barcode">
                Código de barras (EAN)
              </label>
              {/* Texto com teclado numérico, e não type="number": o número
                  perderia os zeros à esquerda de um UPC-A. O leitor USB
                  "digita" os dígitos e um Enter, que aqui não envia o
                  formulário: a leitura só preenche o campo. */}
              <input
                ref={barcodeRef}
                id="product-barcode"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className={`${styles.input}${fieldErrors.barcode ? ` ${styles.error}` : ''}`}
                placeholder="Ex: 7891033481026"
                maxLength={14}
                value={barcode}
                onChange={(e) =>
                  changeField(
                    'barcode',
                    e.target.value.replace(/\s/g, ''),
                    setBarcode,
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
                aria-describedby="product-barcode-hint"
                {...errorAttributes('barcode')}
                {...(barcodeOwner
                  ? {
                      'aria-invalid': true,
                      'aria-describedby': BARCODE_OWNER_ID,
                    }
                  : {})}
              />
              {barcodeOwner ? (
                // O código é de outro produto: em vez do erro solto, o aviso
                // diz de qual e oferece os dois caminhos.
                <div id={BARCODE_OWNER_ID} className={styles.barcodeOwner}>
                  <span>
                    Este código já é do produto{' '}
                    <strong>{barcodeOwner.name}</strong>.
                  </span>
                  <span className={styles.barcodeOwnerActions}>
                    {onOpenProduct && (
                      <button
                        type="button"
                        className={styles.barcodeOwnerBtn}
                        onClick={() => openBarcodeOwner(barcodeOwner)}
                        disabled={loading}
                      >
                        Abrir produto
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.barcodeOwnerBtn}
                      onClick={clearBarcode}
                      disabled={loading}
                    >
                      Limpar código
                    </button>
                  </span>
                </div>
              ) : fieldErrors.barcode ? (
                <FieldError field="barcode" message={fieldErrors.barcode} />
              ) : (
                <span id="product-barcode-hint" className={styles.fieldHint}>
                  Opcional — use o leitor ou digite os números
                </span>
              )}
              {/* Sempre na página, só o texto muda: o leitor de tela anuncia
                  a leitura mesmo com o foco em outro campo. */}
              <span className="visually-hidden" role="status">
                {scanStatus}
              </span>
            </div>
          </div>

          {/* Descrição: não é obrigatória para o backend, mas é o que o
              cliente lê no catálogo para decidir. */}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="product-description">
              Descrição <span className={styles.labelNote}>(recomendada)</span>
            </label>
            <textarea
              id={DESCRIPTION_ID}
              className={styles.textarea}
              placeholder="Detalhes adicionais do produto..."
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-describedby="product-description-hint"
            />
            <span id="product-description-hint" className={styles.fieldHint}>
              O cliente vê a descrição no catálogo. Conte o que ajuda na
              escolha, como tamanho, sabor ou material.
            </span>
          </div>

          {/* Coleção e características: o catálogo mostra a coleção ao lado
              da categoria e as características na página do produto. */}
          <CountedTextField
            id={FIELD_FOCUS_IDS.collection}
            label="Coleção"
            value={collection}
            onChange={(value) =>
              changeField('collection', value, setCollection)
            }
            maxLength={COLLECTION_MAX_LENGTH}
            placeholder="Ex: Coleção Essencial"
            hint="Opcional — o catálogo mostra ao lado da categoria"
            error={fieldErrors.collection}
            errorId={errorIdOf('collection')}
          />

          <HighlightsField
            rows={highlights}
            onChange={(rows) => {
              setHighlights(rows);
              if (
                fieldErrors.highlights &&
                !validateProductField('highlights', {
                  ...values,
                  highlights: rows,
                })
              ) {
                setFieldErrors((prev) => ({ ...prev, highlights: undefined }));
              }
            }}
            error={fieldErrors.highlights}
            errorId={errorIdOf('highlights')}
          />

          <SupplierField
            value={supplierId}
            onChange={setSupplierId}
            currentName={product?.supplierName}
          />

          {isEditing ? (
            // A linha toda é o rótulo: tocar em qualquer parte dela liga ou
            // desliga, um alvo bem maior que a chave no celular.
            <label className={styles.toggleRow}>
              <span className={styles.toggleLabel}>
                <span
                  id="product-active-in-catalog-label"
                  className={styles.toggleTitle}
                >
                  Aparece no catálogo
                </span>
                <span
                  id="product-active-in-catalog-hint"
                  className={styles.toggleDesc}
                >
                  Desligado, o produto sai do catálogo público e continua aqui
                  no ERP.
                </span>
              </span>
              <span className={styles.toggle}>
                <input
                  type="checkbox"
                  role="switch"
                  checked={isActiveInCatalog}
                  onChange={(e) => setIsActiveInCatalog(e.target.checked)}
                  aria-labelledby="product-active-in-catalog-label"
                  aria-describedby="product-active-in-catalog-hint"
                />
                <span className={styles.toggleSlider} aria-hidden="true" />
              </span>
            </label>
          ) : (
            // No cadastro o produto entra no catálogo; a chave fica na edição.
            <div className={styles.infoNote}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {/* Um só item no flex, para o <strong> não quebrar a frase. */}
              <span>
                Produto criado como <strong>ativo</strong>, ou seja, aparece no
                catálogo público, por padrão. O status pode ser alterado após o
                cadastro.
              </span>
            </div>
          )}

          {/* Destaque manual, sem prazo: fica até alguém desligar. */}
          <label className={styles.toggleRow}>
            <span className={styles.toggleLabel}>
              <span id="product-featured-label" className={styles.toggleTitle}>
                Destaque na vitrine
              </span>
              <span id="product-featured-hint" className={styles.toggleDesc}>
                Ligado, o produto aparece em "Destaques da Semana" no catálogo.
              </span>
            </span>
            <span className={styles.toggle}>
              <input
                id={FIELD_FOCUS_IDS.isFeatured}
                type="checkbox"
                role="switch"
                checked={isFeatured}
                onChange={(e) => {
                  setIsFeatured(e.target.checked);
                  setFieldErrors((prev) => ({
                    ...prev,
                    isFeatured: undefined,
                  }));
                }}
                aria-labelledby="product-featured-label"
                aria-describedby={[
                  'product-featured-hint',
                  featuredHiddenFromCatalog ? FEATURED_WARNING_ID : '',
                  fieldErrors.isFeatured ? errorIdOf('isFeatured') : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-invalid={fieldErrors.isFeatured ? true : undefined}
              />
              <span className={styles.toggleSlider} aria-hidden="true" />
            </span>
          </label>
          {/* Em destaque mas fora do catálogo: o cliente não vê o produto. */}
          {featuredHiddenFromCatalog && (
            <p id={FEATURED_WARNING_ID} className={styles.featuredWarning}>
              O produto está em destaque, mas não aparece no catálogo. Ligue
              "Aparece no catálogo" para ele entrar em "Destaques da Semana".
            </p>
          )}
          <FieldError field="isFeatured" message={fieldErrors.isFeatured} />

          {/* Erro global */}
          {error && (
            <div ref={formErrorRef} className={styles.formError} role="alert">
              {error}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className={styles.modalFooter}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={requestClose}
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="product-form"
            className={styles.submitBtn}
            disabled={loading || preparingImage || productGone}
          >
            {loading ? (
              'Salvando...'
            ) : (
              <>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {isEditing ? 'Salvar alterações' : 'Salvar produto'}
              </>
            )}
          </button>
        </div>
      </div>

      {confirmingDiscard && (
        <DiscardConfirmDialog
          editing={isEditing}
          hasPhoto={Boolean(image) || preparingImage}
          onKeepEditing={keepEditing}
          onDiscard={
            productToOpen && onOpenProduct
              ? () => onOpenProduct(productToOpen)
              : onClose
          }
        />
      )}
    </div>
  );
}
