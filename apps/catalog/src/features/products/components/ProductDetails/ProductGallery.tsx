import { X, ZoomIn } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { Dialog } from '../../../../components/Dialog/Dialog.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductGallery.module.css';

type ProductGalleryProps = {
  productName: string;
  /** Fotos do produto, a principal primeiro. Vazia quando não há foto. */
  images: string[];
  /** Selos sobre a foto ("Em Estoque", "Oferta Ativa"), já posicionados. */
  children?: ReactNode;
};

// Foto do produto com os selos por cima e, quando há mais de uma foto, as
// miniaturas e a foto ampliada em tela cheia. A principal abre selecionada.
export function ProductGallery({
  productName,
  images,
  children,
}: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const zoomButtonRef = useRef<HTMLButtonElement>(null);
  const selectedImage = images[selectedIndex] ?? null;
  // Com uma foto só, a galeria é só a foto: sem miniaturas e sem ampliar.
  const canZoom = images.length > 1;

  return (
    <div className={styles.gallery}>
      <div className={styles.media}>
        <ProductImage
          src={selectedImage}
          alt={productName}
          className={styles.photo}
        />
        {children}
        {/* Sem foto, não há o que ampliar. */}
        {canZoom && selectedImage && (
          <button
            ref={zoomButtonRef}
            type="button"
            className={styles.zoomButton}
            aria-label="Ampliar foto"
            aria-haspopup="dialog"
            onClick={() => setIsZoomOpen(true)}
          >
            <ZoomIn size={20} />
          </button>
        )}
      </div>

      {images.length > 1 && (
        <ul className={styles.thumbnails} aria-label="Fotos do produto">
          {images.map((image, index) => (
            // A mesma foto pode se repetir na galeria: a chave é a posição.
            <li key={index}>
              <button
                type="button"
                className={styles.thumbnail}
                aria-label={`Foto ${index + 1} de ${images.length}`}
                aria-pressed={index === selectedIndex}
                onClick={() => setSelectedIndex(index)}
              >
                <img
                  src={image}
                  alt=""
                  loading="lazy"
                  className={styles.thumbnailImage}
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {canZoom && selectedImage && (
        <Dialog
          open={isZoomOpen}
          onClose={() => setIsZoomOpen(false)}
          label={`Foto ampliada de ${productName}`}
          returnFocusRef={zoomButtonRef}
          className={styles.viewer}
        >
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Fechar"
            onClick={() => setIsZoomOpen(false)}
          >
            <X size={20} />
          </button>
          <img
            src={selectedImage}
            alt={productName}
            className={styles.viewerImage}
          />
        </Dialog>
      )}
    </div>
  );
}
