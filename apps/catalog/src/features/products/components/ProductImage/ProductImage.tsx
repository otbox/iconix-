import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import styles from './ProductImage.module.css';

type ProductImageProps = {
  src: string | null;
  alt: string;
  className?: string;
};

export function ProductImage({ src, alt, className }: ProductImageProps) {
  // Guarda qual URL falhou (e não só "falhou ou não"), para que uma nova
  // URL volte a ser tentada sem precisar de efeito para resetar o estado.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const shouldShowPlaceholder = !src || failedSrc === src;
  const imageClassName = className
    ? `${styles.image} ${className}`
    : styles.image;

  if (shouldShowPlaceholder) {
    return (
      <div
        role="img"
        aria-label={`${alt} (sem foto)`}
        className={`${imageClassName} ${styles.placeholder}`}
      >
        <ImageOff size={32} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={imageClassName}
      onError={() => setFailedSrc(src)}
    />
  );
}
