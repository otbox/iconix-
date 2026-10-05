import { useEffect } from 'react';
import styles from './StatusToast.module.css';

// O id troca a cada aviso, para repetir o mesmo texto (dois cadastros
// seguidos) reiniciar o tempo e ser anunciado de novo.
export interface ToastMessage {
  id: number;
  text: string;
}

interface StatusToastProps {
  message: ToastMessage | null;
  onDismiss: () => void;
}

const TOAST_DURATION_MS = 4000;

// Aviso curto de que uma ação deu certo, que some sozinho.
export function StatusToast({ message, onDismiss }: StatusToastProps) {
  useEffect(() => {
    if (!message) return;
    const timeoutId = setTimeout(onDismiss, TOAST_DURATION_MS);
    return () => clearTimeout(timeoutId);
  }, [message, onDismiss]);

  // A região fica sempre na página, vazia quando não há aviso: o leitor de
  // tela só anuncia mudanças numa região que já existia.
  return (
    <div role="status" className={styles.region}>
      {message && (
        <p key={message.id} className={styles.toast}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {message.text}
        </p>
      )}
    </div>
  );
}
