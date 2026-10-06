import { IconClose } from '../icons.js';
import styles from './ResendResult.module.css';

type ResendResultProps = {
  /** Resultado do último "Reenviar pendentes"; null esconde o aviso. */
  message: string | null;
  onDismiss: () => void;
};

/**
 * Resultado do "Reenviar pendentes", acima do conteúdo: no topo não cabe na
 * janela do Tauri. A região fica sempre na página (vazia, não ocupa espaço)
 * para os leitores de tela anunciarem o resultado quando ele chega.
 */
export function ResendResult({ message, onDismiss }: ResendResultProps) {
  return (
    <div role="status">
      {message && (
        <div className={styles.notice}>
          <p className={styles.text}>{message}</p>
          <button
            type="button"
            className={styles.close}
            onClick={onDismiss}
            aria-label="Fechar o resultado do reenvio"
          >
            <IconClose size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
