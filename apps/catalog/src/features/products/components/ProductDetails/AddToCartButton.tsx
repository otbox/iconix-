import { ShoppingCartMinus, ShoppingCartPlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../../../components/Button/Button.js';
import { getButtonClassName } from '../../../../components/Button/buttonClassName.js';
import { ROUTE_PATHS } from '../../../../routePaths.js';
import { useCart } from '../../../cart/useCart.js';
import type { CatalogProduct } from '../../types.js';
import styles from './AddToCartButton.module.css';

type AddToCartButtonProps = {
  product: CatalogProduct;
};

// "Adicionar ao carrinho" da página do produto, com o mesmo carrinho da
// vitrine (useCart). Como o botão do card, ele adiciona ou tira o produto;
// com o produto no carrinho, aparece também o "Ver carrinho". O Figma da
// página não tem esse botão: ele usa o Button do design system.
export function AddToCartButton({ product }: AddToCartButtonProps) {
  const { items, addItem, removeItem } = useCart();
  const isInCart = items.some((item) => item.productId === product.id);
  // O foco continua no botão, que só troca de texto: o aviso diz a quem não
  // enxerga que o carrinho mudou.
  const [announcement, setAnnouncement] = useState('');

  function toggleCartItem() {
    if (isInCart) {
      removeItem(product.id);
      setAnnouncement(`${product.name} removido do carrinho`);
    } else {
      addItem(product.id);
      setAnnouncement(`${product.name} adicionado ao carrinho`);
    }
  }

  return (
    <div className={styles.actions}>
      <Button
        variant={isInCart ? 'outline' : 'secondary'}
        className={styles.button}
        onClick={toggleCartItem}
      >
        {isInCart ? (
          <ShoppingCartMinus size={16} />
        ) : (
          <ShoppingCartPlus size={16} />
        )}
        {isInCart ? 'Remover do carrinho' : 'Adicionar ao carrinho'}
      </Button>
      {isInCart && (
        <Link
          to={ROUTE_PATHS.cart}
          className={getButtonClassName('tonal', styles.button)}
        >
          Ver carrinho
        </Link>
      )}
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
    </div>
  );
}
