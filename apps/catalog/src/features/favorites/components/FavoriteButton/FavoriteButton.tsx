import { Heart } from 'lucide-react';
import { useFavoriteProduct } from '../../useFavoriteProduct.js';
import styles from './FavoriteButton.module.css';

type FavoriteButtonProps = {
  productId: string;
  productName: string;
};

export function FavoriteButton({
  productId,
  productName,
}: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useFavoriteProduct(productId);

  return (
    // O nome fica fixo e o aria-pressed diz se está marcado: o leitor de tela
    // anuncia "Favoritar Relógio Simples, botão de alternância, pressionado".
    <button
      type="button"
      className={styles.button}
      aria-label={`Favoritar ${productName}`}
      aria-pressed={isFavorite}
      onClick={toggleFavorite}
    >
      <Heart size={16} />
    </button>
  );
}
