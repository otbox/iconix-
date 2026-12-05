import { type FormEvent, useId, useMemo, useRef, useState } from 'react';
import {
  INVALID_ENTRY_QUANTITY_MESSAGE,
  type StockEntryState,
} from '../../../application/stock/useStockEntry.js';
import { isValidGtin } from '../../../domain/product/gtin.js';
import type { Product } from '../../../domain/product/product.types.js';
import { formatCode } from '../../../domain/product/productCodes.js';
import { parseEntryQuantity } from '../../../domain/stock/stockEntry.js';
import { Button } from '../../components/Button/Button.js';
import { ProductModal } from '../../components/ProductModal/ProductModal.js';
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner.js';
import { pluralize } from './stockLabels.js';
import styles from './StockEntryMode.module.css';

interface StockEntryModeProps {
  entry: StockEntryState;
  /** Desligado enquanto outro diálogo da página (edição, painel) está aberto. */
  scannerEnabled: boolean;
  /** Produtos da página: o cadastro avisa na hora um código repetido. */
  existingProducts: readonly Product[];
  /** Produto cadastrado pelo atalho: a página recarrega a lista. */
  onProductCreated: () => void;
  onExit: () => void;
  /** Depois de gravar: a página recarrega o estoque e mostra o aviso. */
  onSaved: (message: string) => void;
}

type Feedback =
  | { kind: 'not-found'; code: string }
  | { kind: 'error'; message: string }
  | null;

// "Modo entrada" da tela de Estoque (#300), sem frame da UX: um quadro acima
// da lista, no visual dos cards da página. Enquanto ele está aberto, toda
// leitura do leitor na página vai para a entrada (e não para a busca): cada
// leitura soma 1 no produto, a quantidade pode ser ajustada, e "Confirmar
// entrada" grava tudo de uma vez, como compra. Sair do modo devolve o leitor
// à busca da tela.
export function StockEntryMode({
  entry,
  scannerEnabled,
  existingProducts,
  onProductCreated,
  onExit,
  onSaved,
}: StockEntryModeProps) {
  const titleId = useId();
  const codeId = useId();
  const codeRef = useRef<HTMLInputElement>(null);
  // A página inteira é o escopo: a leitura conta com o foco em qualquer
  // ponto dela, inclusive num campo de quantidade, que volta a ter o que
  // tinha (o useBarcodeScanner desfaz os dígitos do leitor).
  const pageScope = useMemo(() => ({ current: document.body }), []);
  const [codeText, setCodeText] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [statusText, setStatusText] = useState('');
  const [confirmingExit, setConfirmingExit] = useState(false);
  const [showInvalid, setShowInvalid] = useState(false);
  // Código não encontrado com o cadastro aberto por "Cadastrar produto".
  const [registeringCode, setRegisteringCode] = useState<string | null>(null);

  async function handleScan(code: string) {
    setCodeText('');
    setConfirmingExit(false);
    const result = await entry.scan(code);
    if (result.status === 'added') {
      setFeedback(null);
      setStatusText(`${result.product.name}: +1`);
    } else if (result.status === 'not-found') {
      setFeedback({ kind: 'not-found', code: result.code });
      setStatusText('');
    } else {
      setFeedback({ kind: 'error', message: result.message });
      setStatusText('');
    }
  }

  useBarcodeScanner({
    onScan: (code) => void handleScan(code),
    // Com o cadastro aberto, a leitura é do campo de código dele.
    enabled: scannerEnabled && registeringCode === null,
    scope: pageScope,
    codeField: codeRef,
  });

  // Código digitado à mão, com o Enter ou o "Adicionar".
  function handleSubmitCode(e: FormEvent) {
    e.preventDefault();
    if (codeText.trim()) void handleScan(codeText);
  }

  async function handleConfirm() {
    if (entry.saving) return;
    const result = await entry.confirm();
    if (result.status === 'invalid') {
      setShowInvalid(true);
      return;
    }
    if (result.status === 'error') {
      setFeedback({ kind: 'error', message: result.message });
      return;
    }
    setShowInvalid(false);
    setFeedback(null);
    setStatusText('');
    onSaved(
      `Entrada registrada: ${pluralize(result.units, 'unidade', 'unidades')} de ${pluralize(result.items.length, 'produto', 'produtos')}`,
    );
    codeRef.current?.focus();
  }

  // Com itens lidos, sair pede confirmação: a lista se perderia.
  function handleExit() {
    if (entry.lines.length > 0 && !confirmingExit) {
      setConfirmingExit(true);
      return;
    }
    entry.clear();
    onExit();
  }

  const hasLines = entry.lines.length > 0;

  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <header className={styles.header}>
        <div>
          <h2 id={titleId} className={styles.title}>
            Modo entrada
          </h2>
          <p className={styles.hint}>
            Leia os códigos de barras: cada leitura soma 1 un. Ajuste as
            quantidades e confirme para dar entrada no estoque.
          </p>
        </div>
        <Button variant="outline" onClick={handleExit}>
          Sair do modo entrada
        </Button>
      </header>

      {confirmingExit && (
        <div className={styles.alert} role="alert">
          <p>
            Sair descarta{' '}
            {pluralize(entry.lines.length, 'produto lido', 'produtos lidos')}{' '}
            sem dar entrada.
          </p>
          <div className={styles.alertActions}>
            <Button variant="outline" onClick={() => setConfirmingExit(false)}>
              Continuar a entrada
            </Button>
            <Button variant="primary" onClick={handleExit}>
              Descartar e sair
            </Button>
          </div>
        </div>
      )}

      <form className={styles.codeForm} onSubmit={handleSubmitCode} noValidate>
        <label className={styles.label} htmlFor={codeId}>
          Código de barras ou código interno
        </label>
        <div className={styles.codeRow}>
          <input
            ref={codeRef}
            id={codeId}
            type="text"
            autoComplete="off"
            className={styles.input}
            placeholder="Leia ou digite o código"
            maxLength={32}
            value={codeText}
            onChange={(e) => setCodeText(e.target.value)}
          />
          <Button type="submit" variant="tonal">
            Adicionar
          </Button>
        </div>
      </form>

      {feedback?.kind === 'not-found' && (
        <div className={styles.alert} role="alert">
          <p>
            Código <strong>{feedback.code}</strong> não encontrado.
          </p>
          {/* Só um código de barras vai para o cadastro: o código interno
              é o backend que gera. */}
          {isValidGtin(feedback.code) && (
            <Button
              variant="primary"
              onClick={() => setRegisteringCode(feedback.code)}
            >
              Cadastrar produto com este código
            </Button>
          )}
        </div>
      )}

      {/* Depois de cadastrar, o produto novo entra na entrada com 1 un, e a
          leitura continua de onde parou. */}
      {registeringCode !== null && (
        <ProductModal
          initialBarcode={registeringCode}
          existingProducts={existingProducts}
          onClose={() => {
            setRegisteringCode(null);
            codeRef.current?.focus();
          }}
          onSuccess={() => {
            onProductCreated();
            void handleScan(registeringCode);
          }}
        />
      )}
      {feedback?.kind === 'error' && (
        <p className={styles.alert} role="alert">
          {feedback.message}
        </p>
      )}

      <p role="status" className={styles.status}>
        {statusText}
      </p>

      {hasLines ? (
        <ul className={styles.list} aria-label="Produtos da entrada">
          {entry.lines.map((line) => {
            const quantityId = `${codeId}-${line.product.id}`;
            const invalid =
              showInvalid && parseEntryQuantity(line.quantityText) === null;
            return (
              <li key={line.product.id} className={styles.line}>
                <span className={styles.lineText}>
                  <span className={styles.name}>{line.product.name}</span>
                  <span className={styles.code}>
                    {formatCode(line.product.code)}
                    {line.product.barcode ? ` • ${line.product.barcode}` : ''}
                  </span>
                </span>
                <span className={styles.lineControls}>
                  <label className="visually-hidden" htmlFor={quantityId}>
                    Quantidade de {line.product.name}
                  </label>
                  <input
                    id={quantityId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className={styles.quantity}
                    value={line.quantityText}
                    onChange={(e) =>
                      entry.setQuantity(line.product.id, e.target.value)
                    }
                    aria-invalid={invalid || undefined}
                  />
                  <span className={styles.unit} aria-hidden="true">
                    un
                  </span>
                  <button
                    type="button"
                    className={styles.removeBtn}
                    aria-label={`Tirar ${line.product.name} da entrada`}
                    onClick={() => entry.remove(line.product.id)}
                  >
                    Tirar
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.empty}>Nenhum produto lido ainda.</p>
      )}

      {showInvalid && (
        <p className={styles.fieldError} role="alert">
          {INVALID_ENTRY_QUANTITY_MESSAGE}
        </p>
      )}

      <footer className={styles.footer}>
        <span className={styles.total}>
          {pluralize(entry.lines.length, 'produto', 'produtos')} • {entry.units}{' '}
          un
        </span>
        <Button
          variant="primary"
          disabled={!hasLines}
          onClick={() => void handleConfirm()}
        >
          {entry.saving ? 'Registrando...' : 'Confirmar entrada'}
        </Button>
      </footer>
    </section>
  );
}
