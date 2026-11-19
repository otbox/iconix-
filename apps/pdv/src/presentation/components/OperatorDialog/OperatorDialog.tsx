import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import type { OperatorListState } from '../../../application/terminal/useOperator.js';
import {
  operatorInitial,
  type Operator,
} from '../../../domain/terminal/operator.types.js';
import { Button } from '../Button/Button.js';
import { IconClose } from '../icons.js';
import { Kbd } from '../Kbd/Kbd.js';
import { keepTabInside } from '../keepTabInside.js';
import styles from './OperatorDialog.module.css';

type OperatorDialogProps = {
  list: OperatorListState;
  /** Operador atual, destacado na lista; null quando ninguém se identificou. */
  current: Operator | null;
  onSelect: (operator: Operator) => void;
  onRetry: () => void;
  onClose: () => void;
};

// Os cartões atendem pelas teclas 1 a 9, como o "TECLE 1" do Figma.
const MAX_SHORTCUTS = 9;

/**
 * "Selecione o operador" (variante "a" da UX #174): um cartão por operador
 * ativo, escolhido pelo número ou pelo clique. Sem senha nem PIN (PROVISÓRIO,
 * #169). O ESC fecha sem trocar; sem operador, o F4 continua sem finalizar.
 */
export function OperatorDialog({
  list,
  current,
  onSelect,
  onRetry,
  onClose,
}: OperatorDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const operators = list.status === 'ready' ? list.operators : [];

  // Abre com o foco no operador atual (ou no primeiro): o Enter já confirma.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const target =
      dialog.querySelector<HTMLElement>('[aria-current="true"]') ??
      dialog.querySelector<HTMLElement>('[data-operator]') ??
      dialog.querySelector<HTMLElement>('button');
    target?.focus();
  }, [list.status]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (dialogRef.current) keepTabInside(event, dialogRef.current);
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    const position = Number(event.key);
    if (Number.isInteger(position) && position >= 1) {
      const operator = operators[position - 1];
      if (operator && position <= MAX_SHORTCUTS) {
        event.preventDefault();
        onSelect(operator);
      }
      return;
    }
    // As teclas F do caixa não fazem nada com a lista aberta.
    if (/^F\d+$/.test(event.key)) event.preventDefault();
  }

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={handleKeyDown}
      >
        <header className={styles.header}>
          <div>
            <h2 id={titleId} className={styles.title}>
              Selecione o operador
            </h2>
            <p id={descriptionId} className={styles.subtitle}>
              Pressione o número do operador ou clique no nome.
            </p>
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Fechar a lista de operadores"
          >
            <Kbd>ESC</Kbd>
            <IconClose size={18} />
          </button>
        </header>

        <div className={styles.body}>
          {list.status === 'loading' && (
            <p className={styles.state} role="status">
              Carregando operadores…
            </p>
          )}

          {list.status === 'error' && (
            <div className={styles.state} role="alert">
              <p>
                Não foi possível carregar os operadores: o sistema central não
                respondeu e este computador ainda não tem a lista guardada.
              </p>
              <Button variant="subtle" onClick={onRetry}>
                Tentar novamente
              </Button>
            </div>
          )}

          {list.status === 'ready' && operators.length === 0 && (
            <div className={styles.state} role="status">
              <p>Nenhum operador ativo no sistema central.</p>
              <Button variant="subtle" onClick={onRetry}>
                Tentar novamente
              </Button>
            </div>
          )}

          {operators.length > 0 && (
            <ul className={styles.list} aria-label="Operadores ativos">
              {operators.map((operator, index) => {
                const selected = operator.id === current?.id;
                const key = index < MAX_SHORTCUTS ? String(index + 1) : null;
                return (
                  <li key={operator.id}>
                    <button
                      type="button"
                      data-operator
                      className={`${styles.card}${selected ? ` ${styles.selected}` : ''}`}
                      aria-current={selected ? 'true' : undefined}
                      onClick={() => onSelect(operator)}
                    >
                      {key && (
                        <span className={styles.key}>
                          Tecle <Kbd>{key}</Kbd>
                        </span>
                      )}
                      <span className={styles.avatar} aria-hidden="true">
                        {operatorInitial(operator.name)}
                      </span>
                      <span className={styles.name}>{operator.name}</span>
                      <span className={styles.enter}>
                        {selected ? 'Operador atual' : 'Entrar'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {list.status === 'ready' && list.fromCache && (
            <p className={styles.cacheNote}>
              Sistema central fora do ar: lista guardada neste computador.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
