import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { formatPriceInCents } from '../../../domain/money/money.js';
import type { PdvProduct } from '../../../domain/sale/product.types.js';
import { describeStock } from '../../../domain/sale/stockRule.js';
import {
  findProductByCode,
  looksLikeBarcode,
  searchProducts,
} from '../../../domain/sale/productSearch.js';
import { IconSearch } from '../../components/icons.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import styles from './ProductSearch.module.css';

export type ProductSearchHandle = {
  /** Leitura que chegou com o foco fora da busca: entra como se fosse lida aqui. */
  readCode: (code: string) => void;
};

type ProductSearchProps = {
  products: PdvProduct[];
  /** Os produtos ainda não chegaram (abertura do caixa ou recarga). */
  loading: boolean;
  /** Busca os produtos de novo e devolve a lista nova. */
  onReloadProducts: () => Promise<PdvProduct[]>;
  onAddProduct: (product: PdvProduct) => void;
  inputRef: Ref<HTMLInputElement>;
  handleRef?: Ref<ProductSearchHandle>;
};

/**
 * Código lido sem produto. `checking` enquanto os produtos são recarregados;
 * id muda a cada leitura, para o aviso ser anunciado de novo (ver SalePage).
 */
type CodeLookup = {
  code: string;
  status: 'checking' | 'missing' | 'unavailable';
  id: number;
};

/**
 * Busca do caixa (F2). O leitor de código de barras funciona por aqui: ele
 * "digita" o EAN e aperta Enter, e o código completo entra direto na sacola.
 * Um código que não está na lista (só dígitos, de 8 a 14) nunca cai no 1º
 * resultado da busca: os produtos são recarregados uma vez (o produto pode
 * ter sido cadastrado no ERP com o caixa aberto) e, sem ele, a busca avisa.
 */
export function ProductSearch({
  products,
  loading,
  onReloadProducts,
  onAddProduct,
  inputRef,
  handleRef,
}: ProductSearchProps) {
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [lookup, setLookup] = useState<CodeLookup | null>(null);
  const results = useMemo(
    () => searchProducts(products, query),
    [products, query],
  );
  const listId = useId();
  const inputId = useId();
  const showResults = query.trim() !== '';
  const activeIndex = Math.min(highlightedIndex, results.length - 1);
  const optionId = (index: number) => `${listId}-option-${index}`;
  // O aviso vale enquanto a busca tem o código lido.
  const activeLookup = lookup && lookup.code === query.trim() ? lookup : null;
  const lookupCount = useRef(0);
  // O texto da busca e o onAddProduct mais recentes, para a recarga, que
  // termina depois de outras renderizações.
  const latest = useRef({ query, onAddProduct });
  useEffect(() => {
    latest.current = { query, onAddProduct };
  });
  // Seleciona o texto depois que o código lido fora da busca aparece nela.
  const selectPending = useRef(false);
  useLayoutEffect(() => {
    if (!selectPending.current) return;
    selectPending.current = false;
    const input = document.getElementById(inputId);
    if (input instanceof HTMLInputElement) input.select();
  }, [query, inputId]);

  function updateQuery(value: string) {
    setQuery(value);
    setHighlightedIndex(0);
  }

  function add(product: PdvProduct) {
    onAddProduct(product);
    updateQuery('');
  }

  /**
   * Código sem produto na lista: recarrega os produtos uma vez antes de
   * avisar. O texto fica selecionado, então a próxima leitura o substitui e
   * o aviso não prende o leitor.
   */
  async function lookUpCode(code: string) {
    lookupCount.current += 1;
    const id = lookupCount.current;
    setLookup({ code, status: 'checking', id });
    const reloaded = await onReloadProducts();
    // Outra leitura (ou digitação) chegou enquanto recarregava.
    if (latest.current.query.trim() !== code || lookupCount.current !== id) {
      return;
    }
    const product = findProductByCode(reloaded, code);
    if (product) {
      setLookup(null);
      latest.current.onAddProduct(product);
      updateQuery('');
      return;
    }
    setLookup({
      code,
      status: reloaded.length === 0 ? 'unavailable' : 'missing',
      id,
    });
  }

  function readCode(code: string) {
    const product = findProductByCode(products, code);
    if (product) {
      add(product);
      return;
    }
    selectPending.current = true;
    latest.current.query = code;
    updateQuery(code);
    if (looksLikeBarcode(code)) void lookUpCode(code.trim());
  }

  useImperativeHandle(handleRef, () => ({ readCode }));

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
      const exact = findProductByCode(products, query);
      // Código lido sem o produto exato: nunca o 1º resultado da busca.
      const product =
        exact ?? (looksLikeBarcode(query) ? undefined : results[activeIndex]);
      if (product) {
        add(product);
        return;
      }
      // Código desconhecido: o texto fica selecionado e a próxima leitura
      // do leitor o substitui, em vez de se juntar a ele.
      event.currentTarget.select();
      if (looksLikeBarcode(query)) void lookUpCode(query.trim());
    } else if (event.key === 'Escape' && query !== '') {
      // Com texto na busca, o ESC só limpa a busca; não cancela item.
      event.preventDefault();
      event.stopPropagation();
      updateQuery('');
    }
  }

  const showList = showResults && !activeLookup && results.length > 0;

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
          aria-expanded={showList}
          aria-controls={showList ? listId : undefined}
          aria-activedescendant={showList ? optionId(activeIndex) : undefined}
        />
        <Kbd>F2</Kbd>
      </div>

      {showResults &&
        (activeLookup ? (
          <CodeLookupNotice lookup={activeLookup} />
        ) : results.length > 0 ? (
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
        ) : loading ? (
          <p className={styles.empty} role="status">
            Carregando produtos…
          </p>
        ) : products.length === 0 ? (
          <p className={styles.empty} role="status">
            Produtos indisponíveis no momento: nenhum produto foi carregado.
          </p>
        ) : (
          <p className={styles.empty} role="status">
            Nenhum produto encontrado para “{query.trim()}”.
          </p>
        ))}
    </div>
  );
}

/**
 * Aviso do código lido sem produto (Figma "código não cadastrado"): não
 * bloqueia, não tem botão e não tira o foco da busca, então o Enter da
 * próxima leitura não o confirma nem o fecha; ele some com o novo código.
 */
function CodeLookupNotice({ lookup }: { lookup: CodeLookup }) {
  if (lookup.status === 'checking') {
    return (
      <p className={styles.empty} role="status">
        Carregando produtos…
      </p>
    );
  }
  const unavailable = lookup.status === 'unavailable';
  return (
    <p className={styles.alert} role="status">
      <span key={lookup.id} className={styles.alertText}>
        <strong className={styles.alertTitle}>
          {unavailable
            ? 'Produtos indisponíveis no momento'
            : `Código ${lookup.code} não cadastrado`}
        </strong>
        <span>
          {unavailable
            ? 'Nenhum produto foi carregado e a leitura foi descartada. Tente de novo em instantes.'
            : 'Leitura descartada: nada entrou na sacola. Confira o código ou busque pelo nome (F2). O leitor já pode ler o próximo item.'}
        </span>
      </span>
    </p>
  );
}
