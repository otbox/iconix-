import { useId, useState, type KeyboardEvent, type RefObject } from 'react';
import {
  formatBarcode,
  formatCode,
} from '../../../domain/product/productCodes.js';
import { Kbd } from '../Kbd/Kbd.js';
import styles from './StockMovementPanel.module.css';
import {
  findProductByExactCode,
  findProductsByCode,
  type PanelProduct,
} from './stockMovementForm.js';

interface ProductCodeFieldProps {
  id: string;
  inputRef: RefObject<HTMLInputElement | null>;
  products: readonly PanelProduct[];
  /** O que o campo mostra: o texto digitado ou o rótulo do produto escolhido. */
  value: string;
  /** True enquanto o texto é o digitado, e não o rótulo do produto. */
  typing: boolean;
  onType: (text: string) => void;
  onSelect: (product: PanelProduct) => void;
  /** Enter com o produto já escolhido: segue para a quantidade. */
  onConfirmSelection: () => void;
  notFound: boolean;
  onNotFound: () => void;
  error?: string;
  errorId: string;
}

function IconBarcode() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <path d="M7 8v8M10 8v8M13 8v8M16 8v8" />
    </svg>
  );
}

// Campo "Código de Barras (EAN) ou Código Interno" com sugestões (combobox): aceita o
// que a pessoa digita e a leitura do leitor, que chega como dígitos rápidos
// seguidos de Enter. A primeira sugestão já vem marcada, então o Enter
// escolhe o produto mesmo sem usar as setas.
export function ProductCodeField({
  id,
  inputRef,
  products,
  value,
  typing,
  onType,
  onSelect,
  onConfirmSelection,
  notFound,
  onNotFound,
  error,
  errorId,
}: ProductCodeFieldProps) {
  const listId = useId();
  const notFoundId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  // Esc e a saída do campo fecham a lista; digitar de novo abre.
  const [listDismissed, setListDismissed] = useState(false);

  const suggestions = typing ? findProductsByCode(products, value) : [];
  const listOpen = suggestions.length > 0 && !listDismissed;
  const active = listOpen
    ? suggestions[Math.min(activeIndex, suggestions.length - 1)]
    : undefined;
  const optionId = (index: number) => `${listId}-option-${index}`;

  function choose(product: PanelProduct) {
    setListDismissed(true);
    onSelect(product);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (suggestions.length === 0) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setListDismissed(false);
      setActiveIndex((current) =>
        listOpen
          ? (current + step + suggestions.length) % suggestions.length
          : 0,
      );
      return;
    }

    if (e.key === 'Escape' && listOpen) {
      // Fecha só a lista: o painel continua aberto (ele ignora o Esc já
      // atendido).
      e.preventDefault();
      setListDismissed(true);
      return;
    }

    if (e.key !== 'Enter') return;
    // O Enter aqui escolhe o produto; ele nunca envia o formulário.
    e.preventDefault();
    if (!typing) {
      if (value) onConfirmSelection();
      return;
    }
    const exact = findProductByExactCode(products, value);
    const chosen = exact ?? active ?? suggestions[0];
    if (chosen) choose(chosen);
    else if (value.trim()) onNotFound();
  }

  // Só uma mensagem aparece por vez: a do código que não existe vem antes.
  const describedBy = notFound ? notFoundId : error ? errorId : undefined;

  return (
    <div className={styles.codeField}>
      <div className={`${styles.codeBox}${error ? ` ${styles.invalid}` : ''}`}>
        <span className={styles.codeIcon}>
          <IconBarcode />
        </span>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          className={styles.codeInput}
          autoComplete="off"
          spellCheck={false}
          placeholder="Leia ou digite o código, ou busque pelo nome"
          aria-autocomplete="list"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-activedescendant={
            active ? optionId(suggestions.indexOf(active)) : undefined
          }
          aria-keyshortcuts="L F2"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          value={value}
          onChange={(e) => {
            setActiveIndex(0);
            setListDismissed(false);
            onType(e.target.value);
          }}
          // Com o produto escolhido, o texto todo fica marcado: a próxima
          // leitura ou digitação troca o produto, em vez de se juntar ao
          // nome dele.
          onFocus={(e) => {
            if (!typing) e.currentTarget.select();
          }}
          onBlur={() => setListDismissed(true)}
          onKeyDown={handleKeyDown}
        />
        <span className={styles.codeKeys} aria-hidden="true">
          <Kbd>L</Kbd>
          <Kbd>F2</Kbd>
        </span>
      </div>

      {/* A lista fica sempre na página (vazia quando fechada), para o
          aria-controls apontar para um elemento que existe. */}
      <ul
        id={listId}
        role="listbox"
        aria-label="Produtos encontrados"
        className={styles.suggestions}
        hidden={!listOpen}
      >
        {listOpen &&
          suggestions.map((suggestion, index) => (
            <li
              key={suggestion.product.id}
              id={optionId(index)}
              role="option"
              aria-selected={suggestion === active}
              className={styles.suggestion}
              // O mousedown tiraria o foco do campo e fecharia a lista antes
              // do clique.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(suggestion)}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <span className={styles.suggestionThumb}>
                {suggestion.product.imageUrl && (
                  <img src={suggestion.product.imageUrl} alt="" />
                )}
              </span>
              <span className={styles.suggestionText}>
                <span className={styles.suggestionName}>
                  {suggestion.product.name}
                </span>
                <span className={styles.suggestionCodes}>
                  {formatCode(suggestion.product.code)} • EAN:{' '}
                  {formatBarcode(suggestion.product.barcode)}
                </span>
              </span>
            </li>
          ))}
      </ul>

      {notFound && (
        <p id={notFoundId} role="alert" className={styles.fieldError}>
          Produto não encontrado. Confira o código ou busque pelo nome.
        </p>
      )}
      {error && !notFound && (
        <p id={errorId} className={styles.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}
