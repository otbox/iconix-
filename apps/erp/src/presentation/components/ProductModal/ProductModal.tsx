import { useEffect, useRef, useState } from 'react';
import { useCreateProduct } from '../../../application/product/useCreateProduct.js';
import { useUpdateProduct } from '../../../application/product/useUpdateProduct.js';
import {
  PRODUCT_CATEGORIES,
  type Product,
  type ProductCategory,
} from '../../../domain/product/product.types.js';
import styles from './ProductModal.module.css';

interface ProductModalProps {
  product?: Product;
  onClose: () => void;
  onSuccess: (message?: string) => void;
}

function toCents(value: string): number {
  const num = parseFloat(value.replace(',', '.'));
  return isNaN(num) ? 0 : Math.round(num * 100);
}

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function ProductModal({
  product,
  onClose,
  onSuccess,
}: ProductModalProps) {
  const isEdit = Boolean(product);
  const { create, loading: creating, error: createError } = useCreateProduct();
  const { update, loading: updating, error: updateError } = useUpdateProduct();
  const loading = creating || updating;
  const error = isEdit ? updateError : createError;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(product?.name ?? '');
  const [category, setCategory] = useState<ProductCategory | ''>(
    product?.category ?? '',
  );
  const [sellingPrice, setSellingPrice] = useState(
    product ? centsToInput(product.sellingPrice) : '',
  );
  const [costPrice, setCostPrice] = useState(
    product ? centsToInput(product.costPrice) : '',
  );
  const [description, setDescription] = useState(product?.description ?? '');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(
    product?.imageUrl ?? null,
  );
  const [isActiveInCatalog, setIsActiveInCatalog] = useState(
    product?.isActiveInCatalog ?? true,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImage(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  }

  function validate(): boolean {
    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = 'Nome é obrigatório';
    if (!category) errors.category = 'Categoria é obrigatória';
    if (!sellingPrice || toCents(sellingPrice) <= 0)
      errors.sellingPrice = 'Informe um preço de venda válido';
    if (!isEdit && !image) errors.image = 'Imagem é obrigatória';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate() || !category) return;

    if (isEdit && product) {
      const ok = await update(product.id, {
        name: name.trim(),
        category: category as ProductCategory,
        sellingPrice: toCents(sellingPrice),
        costPrice: costPrice ? toCents(costPrice) : 0,
        description: description.trim(),
        isActiveInCatalog,
        image: image ?? undefined,
      });

      if (ok) {
        onSuccess('Produto atualizado');
        onClose();
      }
      return;
    }

    if (!image) return;

    const ok = await create({
      name: name.trim(),
      category: category as ProductCategory,
      sellingPrice: toCents(sellingPrice),
      costPrice: costPrice ? toCents(costPrice) : undefined,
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
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle} id="modal-title">
            {isEdit ? 'Editar produto' : 'Novo Produto'}
          </h2>
          <button
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <form
          className={styles.modalBody}
          onSubmit={handleSubmit}
          id="product-form"
        >
          <div className={styles.imageUpload}>
            <div
              className={styles.imagePreview}
              onClick={() => fileInputRef.current?.click()}
            >
              {imagePreviewUrl ? (
                <img src={imagePreviewUrl} alt="Preview" />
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
              <span className={styles.imageLabel}>
                Foto do produto
                {!isEdit && (
                  <>
                    {' '}
                    <span className={styles.required}>*</span>
                  </>
                )}
              </span>
              <span className={styles.imageHint}>
                {isEdit
                  ? 'Opcional — sem foto nova, permanece a atual · JPG, PNG ou WEBP'
                  : 'JPG, PNG ou WEBP · máx. 5 MB'}
              </span>
              {fieldErrors.image && (
                <span
                  style={{ fontSize: '0.75rem', color: 'var(--color-danger)' }}
                >
                  {fieldErrors.image}
                </span>
              )}
              <button
                type="button"
                className={styles.imageBrowseBtn}
                onClick={() => fileInputRef.current?.click()}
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
                {image || imagePreviewUrl
                  ? 'Trocar imagem'
                  : 'Selecionar imagem'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={styles.fileInput}
                onChange={handleImageChange}
              />
            </div>
          </div>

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

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-selling-price">
                Preço de venda <span className={styles.required}>*</span>
              </label>
              <div
                className={`${styles.pricePrefix}${fieldErrors.sellingPrice ? ` ${styles.error}` : ''}`}
              >
                <span className={styles.pricePrefixLabel}>R$</span>
                <input
                  id="product-selling-price"
                  type="number"
                  min="0"
                  step="0.01"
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
              <div className={styles.pricePrefix}>
                <span className={styles.pricePrefixLabel}>R$</span>
                <input
                  id="product-cost-price"
                  type="number"
                  min="0"
                  step="0.01"
                  className={styles.priceInput}
                  placeholder="0,00"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                />
              </div>
              <span className={styles.fieldHint}>
                Opcional — não aparece no catálogo
              </span>
            </div>
          </div>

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

          {isEdit ? (
            <div className={styles.toggleRow}>
              <div className={styles.toggleLabel}>
                <span className={styles.toggleTitle}>Aparece no catálogo</span>
                <span className={styles.toggleDesc}>
                  Quando desligado, o produto fica oculto no catálogo público
                </span>
              </div>
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={isActiveInCatalog}
                  onChange={(e) => setIsActiveInCatalog(e.target.checked)}
                  aria-label="Aparece no catálogo"
                />
                <span className={styles.toggleSlider} />
              </label>
            </div>
          ) : (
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
              Produto criado como <strong>ativo</strong> por padrão. O status
              pode ser alterado após o cadastro.
            </div>
          )}

          {error && <div className={styles.formError}>{error}</div>}
        </form>

        <div className={styles.modalFooter}>
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="product-form"
            className={styles.submitBtn}
            disabled={loading}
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
