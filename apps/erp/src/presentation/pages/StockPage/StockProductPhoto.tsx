import { useState } from 'react';
import { IconImage } from './StockIcons.js';

type StockProductPhotoProps = {
  imageUrl: string;
  className: string;
  placeholderClassName: string;
};

// A foto é decorativa: o nome do produto vem logo ao lado. Sem foto ou com o
// link quebrado, entra o ícone de imagem, para a linha não ficar com um
// buraco. Quem usa passa `key={imageUrl}`, para uma foto nova ter outra
// chance depois de uma que falhou.
export function StockProductPhoto({
  imageUrl,
  className,
  placeholderClassName,
}: StockProductPhotoProps) {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) {
    return (
      <span className={placeholderClassName} aria-hidden="true">
        <IconImage />
      </span>
    );
  }

  return (
    <img
      src={imageUrl}
      alt=""
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
