import { Share2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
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
  className?: string;
};

export function ShareButton({
  label,
  getShareData,
  className,
}: ShareButtonProps) {
  const manualCopyInputId = useId();
  const [isSharing, setIsSharing] = useState(false);
  const [result, setResult] = useState<ShareLinkResult | null>(null);

  useEffect(() => {
    if (result?.outcome !== 'copied') return;

    const timeoutId = setTimeout(
      () => setResult(null),
      COPIED_FEEDBACK_DURATION_MS,
    );
    return () => clearTimeout(timeoutId);
  }, [result]);

  async function handleClick() {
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
    <div
      className={className ? `${styles.wrapper} ${className}` : styles.wrapper}
    >
      <button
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

      {result?.outcome === 'manual' && (
        <div className={styles.manualCopy}>
          {/* Label separado (e não envolvendo o campo) para o nome acessível
              ser só "Copie o link", sem o endereço inteiro junto. */}
          <label htmlFor={manualCopyInputId}>Copie o link</label>
          <input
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
