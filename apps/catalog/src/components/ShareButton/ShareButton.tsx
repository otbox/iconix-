import { Share2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import styles from './ShareButton.module.css';
import {
  shareLink,
  type ShareLinkData,
  type ShareLinkResult,
} from './shareLink.js';

// Tempo que o aviso "Link copiado" fica na tela.
const COPIED_FEEDBACK_DURATION_MS = 3000;

type ShareButtonProps = {
  /** Rótulo acessível do botão de ícone (ex.: "Compartilhar produto"). */
  label: string;
  /** Lido só no clique, para pegar o título e o endereço daquele momento. */
  getShareData: () => ShareLinkData;
};

export function ShareButton({ label, getShareData }: ShareButtonProps) {
  const manualCopyInputId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const manualCopyInputRef = useRef<HTMLInputElement>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [result, setResult] = useState<ShareLinkResult | null>(null);
  const isManualCopyOpen = result?.outcome === 'manual';

  useEffect(() => {
    if (result?.outcome !== 'copied') return;

    const timeoutId = setTimeout(
      () => setResult(null),
      COPIED_FEEDBACK_DURATION_MS,
    );
    return () => clearTimeout(timeoutId);
  }, [result]);

  // O foco vai para o campo assim que a caixa abre: o leitor de tela anuncia
  // "Copie o link" e o texto já fica selecionado (ver o onFocus do campo).
  useEffect(() => {
    if (isManualCopyOpen) {
      manualCopyInputRef.current?.focus();
    }
  }, [isManualCopyOpen]);

  function closeManualCopy() {
    setResult(null);
    buttonRef.current?.focus();
  }

  function handleManualCopyKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      closeManualCopy();
    }
  }

  async function handleClick() {
    // Com a caixa de copiar aberta, o segundo toque fecha a caixa (tentar de
    // novo cairia no mesmo caso e reabriria a caixa).
    if (isManualCopyOpen) {
      closeManualCopy();
      return;
    }
    // Um segundo toque com a folha do sistema aberta faria o navegador
    // recusar a chamada (InvalidStateError).
    if (isSharing) return;

    setIsSharing(true);
    setResult(null);
    try {
      setResult(await shareLink(getShareData()));
    } finally {
      setIsSharing(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-label={label}
        onClick={handleClick}
      >
        <Share2 size={20} />
      </button>

      {/* Região sempre montada: o leitor de tela anuncia quando o texto muda. */}
      <p role="status" className={styles.feedback}>
        {result?.outcome === 'copied' && 'Link copiado'}
      </p>

      {isManualCopyOpen && (
        <div className={styles.manualCopy} onKeyDown={handleManualCopyKeyDown}>
          <div className={styles.manualCopyHeader}>
            {/* Label separado (e não envolvendo o campo) para o nome acessível
                ser só "Copie o link", sem o endereço inteiro junto. */}
            <label htmlFor={manualCopyInputId}>Copie o link</label>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="Fechar"
              onClick={closeManualCopy}
            >
              <X size={20} />
            </button>
          </div>
          <input
            ref={manualCopyInputRef}
            id={manualCopyInputId}
            type="text"
            readOnly
            value={result.url}
            className={styles.manualInput}
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      )}
    </div>
  );
}
