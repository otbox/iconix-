import { useEffect, useRef, useState } from 'react';
import { useCreateProduct } from '../../../application/product/useCreateProduct.js';
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../../../domain/product/product.types.js';
import { keepTabInside } from './keepTabInside.js';
import { parsePriceToCents } from './priceInput.js';
import {
  prepareProductImage,
  ProductImageError,
  UNREADABLE_IMAGE_MESSAGE,
} from './productImage.js';
import styles from './ProductModal.module.css';

interface ProductModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

// Campos validados, na ordem em que aparecem na tela, com o elemento que
// recebe o foco quando o campo tem erro. A imagem não tem campo visível: o
// foco vai para "Escolher da galeria", que aparece em qualquer tela ("Tirar
// foto" some no computador).
const FIELD_FOCUS_IDS = {
  image: 'product-image-gallery-button',
  name: 'product-name',
  category: 'product-category',
  sellingPrice: 'product-selling-price',
  costPrice: 'product-cost-price',
} as const;

type ProductFormField = keyof typeof FIELD_FOCUS_IDS;
type FieldErrors = Partial<Record<ProductFormField, string>>;

// O que a região de status diz sobre a foto. A recusa não entra aqui: ela
// vai pelo alerta do campo.
type ImageStatus = 'idle' | 'preparing' | 'ready';
const IMAGE_STATUS_TEXT: Record<ImageStatus, string> = {
  idle: '',
  preparing: 'Preparando a foto...',
  ready: 'Foto pronta.',
};

export function ProductModal({ onClose, onSuccess }: ProductModalProps) {
  const { create, loading, error } = useCreateProduct();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory | ''>('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageStatus, setImageStatus] = useState<ImageStatus>('idle');
  const preparingImage = imageStatus === 'preparing';
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // URL da prévia atual, para liberá-la ao trocar de foto ou ao fechar.
  const previewUrlRef = useRef<string | null>(null);
  // Conta as fotos escolhidas: se outra chega enquanto a anterior ainda é
  // preparada, o resultado da anterior é descartado.
  const imageRequestRef = useRef(0);

  // Ao abrir, o foco vai para o diálogo e não para um campo, para o teclado
  // do celular não cobrir o formulário logo de cara. Ao fechar, ele volta
  // para quem abriu (o botão "Novo Produto").
  useEffect(() => {
    const trigger = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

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

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!name.trim()) errors.name = 'Nome é obrigatório';
    if (!category) errors.category = 'Categoria é obrigatória';
    const sellingCents = parsePriceToCents(sellingPrice);
    if (sellingCents === undefined || sellingCents <= 0)
      errors.sellingPrice = 'Informe um preço de venda válido';
    if (costPrice.trim() && parsePriceToCents(costPrice) === undefined)
      errors.costPrice = 'Informe um preço de custo válido';
    if (!image) errors.image = 'Imagem é obrigatória';
    setFieldErrors(errors);
    return errors;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (preparingImage) return;
    // Com o formulário rolado (celular), o erro pode estar fora da tela: o
    // foco leva o usuário até o primeiro campo errado e a tela rola junto.
    const errors = validate();
    const firstInvalid = (
      Object.keys(FIELD_FOCUS_IDS) as ProductFormField[]
    ).find((field) => errors[field]);
    if (firstInvalid) {
      document.getElementById(FIELD_FOCUS_IDS[firstInvalid])?.focus();
      return;
    }

    const sellingCents = parsePriceToCents(sellingPrice);
    if (!image || !category || sellingCents === undefined) return;

    const ok = await create({
      name: name.trim(),
      category: category as ProductCategory,
      sellingPrice: sellingCents,
      costPrice: costPrice.trim() ? parsePriceToCents(costPrice) : undefined,
      description: description.trim() || undefined,
      image,
    });

    if (ok) {
      onSuccess();
      onClose();
    }
  }

  return (
    <div
      className={styles.overlay}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        onKeyDown={(e) => keepTabInside(e, e.currentTarget)}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
      >
        {/* Header */}
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle} id="modal-title">
            Novo Produto
          </h2>
          <button
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Fechar"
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
                  role="alert"
                  style={{ fontSize: '0.75rem', color: 'var(--color-danger)' }}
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
                <button
                  id={FIELD_FOCUS_IDS.image}
                  type="button"
                  className={styles.imageBrowseBtn}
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
                onChange={(e) => setName(e.target.value)}
              />
              {fieldErrors.name && (
                <span
                  className={styles.fieldHint}
                  style={{ color: 'var(--color-danger)' }}
                >
                  {fieldErrors.name}
                </span>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-category">
                Categoria <span className={styles.required}>*</span>
              </label>
              <select
                id="product-category"
                className={`${styles.select}${fieldErrors.category ? ` ${styles.error}` : ''}`}
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
              >
                <option value="" disabled>
                  Selecione...
                </option>
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <span
                  className={styles.fieldHint}
                  style={{ color: 'var(--color-danger)' }}
                >
                  {fieldErrors.category}
                </span>
              )}
            </div>
          </div>

          {/* Preços */}
          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-selling-price">
                Preço de venda <span className={styles.required}>*</span>
              </label>
              <div
                className={`${styles.pricePrefix}${fieldErrors.sellingPrice ? ` ${styles.error}` : ''}`}
              >
                <span className={styles.pricePrefixLabel}>R$</span>
                {/* Texto com teclado decimal, e não type="number": no
                    celular o número aceita mal a vírgula dos centavos. */}
                <input
                  id="product-selling-price"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  className={styles.priceInput}
                  placeholder="0,00"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                />
              </div>
              {fieldErrors.sellingPrice && (
                <span
                  className={styles.fieldHint}
                  style={{ color: 'var(--color-danger)' }}
                >
                  {fieldErrors.sellingPrice}
                </span>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-cost-price">
                Preço de custo
              </label>
              <div
                className={`${styles.pricePrefix}${fieldErrors.costPrice ? ` ${styles.error}` : ''}`}
              >
                <span className={styles.pricePrefixLabel}>R$</span>
                <input
                  id="product-cost-price"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  className={styles.priceInput}
                  placeholder="0,00"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                />
              </div>
              {fieldErrors.costPrice ? (
                <span
                  className={styles.fieldHint}
                  style={{ color: 'var(--color-danger)' }}
                >
                  {fieldErrors.costPrice}
                </span>
              ) : (
                <span className={styles.fieldHint}>
                  Opcional — não aparece no catálogo
                </span>
              )}
            </div>
          </div>

          {/* Descrição */}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="product-description">
              Descrição
            </label>
            <textarea
              id="product-description"
              className={styles.textarea}
              placeholder="Detalhes adicionais do produto..."
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Nota informativa — status só editável após criação */}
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
            Produto criado como <strong>ativo</strong> por padrão. O status pode
            ser alterado após o cadastro.
          </div>

          {/* Erro global */}
          {error && (
            <div ref={formErrorRef} className={styles.formError} role="alert">
              {error}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className={styles.modalFooter}>
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="product-form"
            className={styles.submitBtn}
            disabled={loading || preparingImage}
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
                Salvar produto
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
