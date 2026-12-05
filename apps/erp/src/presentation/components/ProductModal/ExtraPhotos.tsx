import { useEffect, useRef, useState } from 'react';
import { useProductPhotos } from '../../../application/product/useProductPhotos.js';
import type { Product } from '../../../domain/product/product.types.js';
import { PRODUCT_IMAGES_MAX_TOTAL } from '../../../domain/product/productLimits.js';
import {
  prepareProductImage,
  ProductImageError,
  UNREADABLE_IMAGE_MESSAGE,
} from './productImage.js';
import styles from './ProductModal.module.css';

interface ExtraPhotosProps {
  product: Product;
  /** Uma foto entrou ou saiu no servidor: a lista de produtos recarrega. */
  onChange?: () => void;
}

// Seção "Mais fotos" da edição (#219): a principal primeiro, sem remover
// (ela é trocada em "Foto do produto"), e as adicionais, cada uma com o
// próprio estado de envio ou remoção. As fotos vão para o servidor na hora,
// sem esperar o "Salvar alterações".
export function ExtraPhotos({ product, onChange }: ExtraPhotosProps) {
  const photos = useProductPhotos(product, onChange);
  const inputRef = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const [prepareError, setPrepareError] = useState<string | null>(null);
  // Foto cuja remoção espera a confirmação.
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  // Prévias criadas aqui, liberadas ao fechar o formulário.
  const previewUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const total = 1 + photos.extras.length + photos.pending.length;
  const canAdd = photos.canAdd && !preparing;
  const error = prepareError ?? photos.error;

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setPrepareError(null);
    setPreparing(true);
    let prepared: File;
    try {
      // O mesmo preparo da foto principal: converte e reduz antes do envio.
      prepared = await prepareProductImage(file);
    } catch (err) {
      setPrepareError(
        err instanceof ProductImageError
          ? err.message
          : UNREADABLE_IMAGE_MESSAGE,
      );
      return;
    } finally {
      setPreparing(false);
    }
    const previewUrl = URL.createObjectURL(prepared);
    previewUrlsRef.current.push(previewUrl);
    await photos.add(prepared, previewUrl);
  }

  return (
    <section
      className={styles.extraPhotos}
      aria-labelledby="extra-photos-title"
    >
      <div className={styles.extraPhotosHeader}>
        <h3 id="extra-photos-title" className={styles.label}>
          Mais fotos
        </h3>
        <span className={styles.counter}>
          {total}/{PRODUCT_IMAGES_MAX_TOTAL}
        </span>
      </div>
      <ul className={styles.thumbList} aria-label="Fotos do produto">
        <li className={styles.thumb}>
          <img src={product.imageUrl} alt="Foto principal" />
          <span className={styles.thumbTag}>Principal</span>
        </li>
        {photos.extras.map((image, index) => {
          const id = image.id ?? '';
          const removing = photos.removingIds.has(id);
          const label = `foto ${index + 2}`;
          return (
            <li key={id} className={styles.thumb} aria-busy={removing}>
              <img src={image.url} alt={`Foto ${index + 2}`} />
              {removing ? (
                <span className={styles.thumbStatus}>Removendo...</span>
              ) : confirmingId === id ? (
                <span className={styles.thumbConfirm}>
                  <button
                    type="button"
                    className={styles.thumbBtn}
                    onClick={() => {
                      setConfirmingId(null);
                      void photos.remove(id);
                    }}
                  >
                    Remover
                  </button>
                  <button
                    type="button"
                    className={styles.thumbBtn}
                    onClick={() => setConfirmingId(null)}
                  >
                    Manter
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className={styles.thumbRemove}
                  aria-label={`Remover ${label}`}
                  title="Remover"
                  onClick={() => setConfirmingId(id)}
                >
                  ✕
                </button>
              )}
            </li>
          );
        })}
        {photos.pending.map((photo) => (
          <li key={photo.key} className={styles.thumb} aria-busy="true">
            <img src={photo.previewUrl} alt="Foto sendo enviada" />
            <span className={styles.thumbStatus}>Enviando...</span>
          </li>
        ))}
      </ul>
      <span className={styles.hintRow}>
        {error ? (
          <span role="alert" className={styles.fieldError}>
            {error}
          </span>
        ) : (
          <span className={styles.fieldHint}>
            {canAdd || preparing
              ? `JPG, PNG ou WEBP · até ${PRODUCT_IMAGES_MAX_TOTAL} fotos, contando a principal. Cada foto é salva na hora.`
              : `Limite de ${PRODUCT_IMAGES_MAX_TOTAL} fotos atingido. Remova uma para adicionar outra.`}
          </span>
        )}
      </span>
      <span className="visually-hidden" role="status">
        {preparing
          ? 'Preparando a foto...'
          : photos.pending.length > 0
            ? 'Enviando a foto...'
            : ''}
      </span>
      <button
        type="button"
        className={styles.highlightAddBtn}
        onClick={() => inputRef.current?.click()}
        disabled={!canAdd}
      >
        <span aria-hidden="true">+ </span>
        Adicionar foto
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className={styles.fileInput}
        onChange={handleFile}
        aria-label="Escolher foto adicional"
      />
    </section>
  );
}
