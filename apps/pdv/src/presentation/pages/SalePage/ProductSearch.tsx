import { useId, useMemo, useState, type KeyboardEvent, type Ref } from 'react';
import { formatPriceInCents } from '../../../domain/money/money.js';
import type { PdvProduct } from '../../../domain/sale/product.types.js';
import { describeStock } from '../../../domain/sale/stockRule.js';
import {
  findProductByCode,
  searchProducts,
} from '../../../domain/sale/productSearch.js';
import { IconSearch } from '../../components/icons.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import styles from './ProductSearch.module.css';

type ProductSearchProps = {
  products: PdvProduct[];
  onAddProduct: (product: PdvProduct) => void;
  inputRef: Ref<HTMLInputElement>;
};

/**
 * Busca do caixa (F2). O leitor de código de barras funciona por aqui: ele
 * "digita" o EAN e aperta Enter, e o código completo entra direto na sacola.
 */
export function ProductSearch({
  products,
  onAddProduct,
  inputRef,
}: ProductSearchProps) {
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const results = useMemo(
    () => searchProducts(products, query),
    [products, query],
  );
  const listId = useId();
  const inputId = useId();
  const showResults = query.trim() !== '';
  const activeIndex = Math.min(highlightedIndex, results.length - 1);
  const optionId = (index: number) => `${listId}-option-${index}`;

  function updateQuery(value: string) {
    setQuery(value);
    setHighlightedIndex(0);
  }

  function add(product: PdvProduct) {
    onAddProduct(product);
    updateQuery('');
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (results.length === 0) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHighlightedIndex(
        (activeIndex + step + results.length) % results.length,
      );
    } else if (event.key === 'Enter' && showResults) {
      event.preventDefault();
      const product =
        findProductByCode(products, query) ?? results[activeIndex];
      if (product) {
        add(product);
      } else {
        // Código desconhecido: o texto fica selecionado e a próxima leitura
        // do leitor o substitui, em vez de se juntar a ele.
        event.currentTarget.select();
      }
    } else if (event.key === 'Escape' && query !== '') {
      // Com texto na busca, o ESC só limpa a busca; não cancela item.
      event.preventDefault();
      event.stopPropagation();
      updateQuery('');
    }
  }

  return (
    <div className={styles.search}>
      <label htmlFor={inputId} className="visually-hidden">
        Buscar item por nome, código ou código de barras
      </label>
      <div className={styles.field}>
        <IconSearch />
        <input
          ref={inputRef}
          id={inputId}
          className={styles.input}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          placeholder="Buscar item por nome, código ou código de barras (EAN)"
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-autocomplete="list"
          aria-expanded={showResults && results.length > 0}
          aria-controls={showResults && results.length > 0 ? listId : undefined}
          aria-activedescendant={
            showResults && results.length > 0
              ? optionId(activeIndex)
              : undefined
          }
        />
        <Kbd>F2</Kbd>
      </div>

      {showResults &&
        (results.length > 0 ? (
          <ul
            id={listId}
            className={styles.results}
            role="listbox"
            aria-label="Produtos encontrados"
          >
            {results.map((product, index) => (
              <li
                key={product.id}
                id={optionId(index)}
                role="option"
                aria-selected={index === activeIndex}
                className={`${styles.option}${index === activeIndex ? ` ${styles.highlighted}` : ''}`}
                // Mantém o foco na busca: o próximo item já pode ser lido.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => add(product)}
              >
                <span className={styles.optionText}>
                  <span className={styles.optionName}>{product.name}</span>
                  <span className={styles.optionCode}>
                    #{product.code}
                    {product.barcode && ` • EAN ${product.barcode}`}
                  </span>
                  <span className={styles.optionStock}>
                    {describeStock(product.stockQuantity)}
                  </span>
                </span>
                <span className={styles.optionPrice}>
                  {formatPriceInCents(product.priceInCents)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty} role="status">
            Nenhum produto encontrado para “{query.trim()}”.
          </p>
        ))}
    </div>
  );
}
