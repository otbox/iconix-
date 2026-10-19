import type { ReactNode } from 'react';
import { formatPriceInCents } from '../../../domain/money/money.js';
import { lineTotalInCents, type CartLine } from '../../../domain/sale/cart.js';
import {
  checkStock,
  describeShortage,
  describeStock,
  STOCK_RULE_MODE,
} from '../../../domain/sale/stockRule.js';
import { IconMinus, IconPlus, IconTrash } from '../../components/icons.js';
import styles from './SaleLines.module.css';

function LineInfo({
  line,
  children,
}: {
  line: CartLine;
  children?: ReactNode;
}) {
  return (
    <div className={styles.info}>
      <span className={styles.name}>{line.product.name}</span>
      <span className={styles.code}>
        #{line.product.code} • {line.product.detail}
      </span>
      {children}
    </div>
  );
}

/**
 * Estoque da linha: "3 un. em estoque", "Estoque não conferido" ou, quando a
 * sacola passou do estoque e a regra é avisar, o aviso em destaque.
 */
function LineStock({ line }: { line: CartLine }) {
  const { stock, outcome } = checkStock(
    line.product.stockQuantity,
    line.quantity,
    STOCK_RULE_MODE,
  );
  if (outcome !== 'add' && stock !== null) {
    return (
      <span className={styles.stockWarning}>
        <span className="visually-hidden">Aviso: </span>
        {describeShortage(stock)}
      </span>
    );
  }
  return <span className={styles.stock}>{describeStock(stock)}</span>;
}

function LineAmounts({ line }: { line: CartLine }) {
  return (
    <div className={styles.amounts}>
      <span className={styles.total}>
        {formatPriceInCents(lineTotalInCents(line))}
      </span>
      <span className={styles.unit}>
        {line.quantity}x {formatPriceInCents(line.product.priceInCents)}
      </span>
    </div>
  );
}

type CartLinesProps = {
  lines: CartLine[];
  selectedProductId: string | null;
  onSelect: (productId: string) => void;
  onChangeQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
};

/** Sacola da venda em andamento: quantidade (− 1 +), valores e remover. */
export function CartLines({
  lines,
  selectedProductId,
  onSelect,
  onChangeQuantity,
  onRemove,
}: CartLinesProps) {
  return (
    <ul className={styles.list} aria-label="Itens na sacola">
      {lines.map((line) => {
        const { id, name } = line.product;
        const selected = id === selectedProductId;
        return (
          // A linha clicada ou com foco vira a selecionada (alvo do ESC).
          <li
            key={id}
            className={`${styles.row}${selected ? ` ${styles.selected}` : ''}`}
            onClick={() => onSelect(id)}
            onFocus={() => onSelect(id)}
          >
            <div
              className={styles.stepper}
              role="group"
              aria-label={`Quantidade de ${name}`}
            >
              <button
                type="button"
                className={styles.stepperButton}
                aria-label={
                  line.quantity === 1
                    ? `Remover ${name}`
                    : `Diminuir quantidade de ${name}`
                }
                onClick={() => onChangeQuantity(id, line.quantity - 1)}
              >
                <IconMinus size={16} />
              </button>
              <span className={styles.stepperValue}>{line.quantity}</span>
              <button
                type="button"
                className={styles.stepperButton}
                aria-label={`Aumentar quantidade de ${name}`}
                onClick={() => onChangeQuantity(id, line.quantity + 1)}
              >
                <IconPlus size={16} />
              </button>
            </div>
            <LineInfo line={line}>
              <LineStock line={line} />
            </LineInfo>
            {selected && <span className="visually-hidden">(selecionado)</span>}
            <LineAmounts line={line} />
            <button
              type="button"
              className={styles.remove}
              aria-label={`Remover ${name} da sacola`}
              onClick={(event) => {
                event.stopPropagation();
                onRemove(id);
              }}
            >
              <IconTrash size={18} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Linhas da venda registrada, só para conferir (chip "2x" do Figma). */
export function RegisteredLines({ lines }: { lines: CartLine[] }) {
  return (
    <ul className={styles.list}>
      {lines.map((line) => (
        <li key={line.product.id} className={styles.row}>
          <span className={styles.quantityChip}>{line.quantity}x</span>
          <LineInfo line={line} />
          <LineAmounts line={line} />
        </li>
      ))}
    </ul>
  );
}
