import { useRef, useState } from 'react';
import type {
  Product,
  ProductImage,
} from '../../domain/product/product.types.js';
import { PRODUCT_IMAGES_MAX_TOTAL } from '../../domain/product/productLimits.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import {
  addProductImage,
  deleteProductImage,
} from '../../infrastructure/api/productApi.js';
import { describeProductSaveError } from './productSaveError.js';

/** O 400 da rota de fotos: o produto já está no limite. */
export const PHOTO_LIMIT_MESSAGE = `O produto já tem ${PRODUCT_IMAGES_MAX_TOTAL} fotos, o limite. Remova uma para adicionar outra.`;

/** Foto ainda a caminho do servidor: a miniatura mostra a prévia. */
export interface PendingPhoto {
  key: number;
  previewUrl: string;
}

interface UseProductPhotosResult {
  /** As fotos adicionais já salvas, na ordem (a principal fica de fora). */
  extras: ProductImage[];
  pending: PendingPhoto[];
  /** Ids das fotos sendo removidas agora. */
  removingIds: ReadonlySet<string>;
  /** Ainda cabe outra foto, contando a principal e as que estão indo. */
  canAdd: boolean;
  error: string | null;
  add: (photo: File, previewUrl: string) => Promise<void>;
  remove: (imageId: string) => Promise<void>;
}

function describePhotoError(error: unknown, fallback: string): string {
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return PHOTO_LIMIT_MESSAGE;
  }
  if (hasBackendStatus(error, HTTP_STATUS.NOT_FOUND)) {
    return 'Este produto foi excluído. Feche o formulário: a lista será atualizada.';
  }
  // 413, 415 e rede: as mesmas mensagens da foto do cadastro.
  return describeProductSaveError(error, fallback);
}

// Fotos adicionais do produto em edição (#219). Cada foto vai para o
// servidor assim que escolhida, sem esperar o "Salvar alterações":
// `onChange` avisa quem precisa recarregar a lista de produtos.
export function useProductPhotos(
  product: Product,
  onChange?: () => void,
): UseProductPhotosResult {
  const [extras, setExtras] = useState(() =>
    product.images.filter((image) => !image.isMain),
  );
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [removingIds, setRemovingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [error, setError] = useState<string | null>(null);
  const nextKeyRef = useRef(0);

  const total = 1 + extras.length + pending.length;
  const canAdd = total < PRODUCT_IMAGES_MAX_TOTAL;

  async function add(photo: File, previewUrl: string) {
    if (!canAdd) {
      setError(PHOTO_LIMIT_MESSAGE);
      return;
    }
    const key = nextKeyRef.current++;
    setError(null);
    setPending((prev) => [...prev, { key, previewUrl }]);
    try {
      const updated = await addProductImage(product.id, photo);
      setExtras(updated.images.filter((image) => !image.isMain));
      onChange?.();
    } catch (err) {
      setError(
        describePhotoError(
          err,
          'Não foi possível enviar a foto. Tente novamente.',
        ),
      );
    } finally {
      setPending((prev) => prev.filter((item) => item.key !== key));
    }
  }

  async function remove(imageId: string) {
    setError(null);
    setRemovingIds((prev) => new Set(prev).add(imageId));
    try {
      await deleteProductImage(product.id, imageId);
      setExtras((prev) => prev.filter((image) => image.id !== imageId));
      onChange?.();
    } catch (err) {
      setError(
        describePhotoError(
          err,
          'Não foi possível remover a foto. Tente novamente.',
        ),
      );
    } finally {
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(imageId);
        return next;
      });
    }
  }

  return { extras, pending, removingIds, canAdd, error, add, remove };
}
