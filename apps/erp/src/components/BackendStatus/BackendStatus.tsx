import styles from './BackendStatus.module.css';
import { useBackendStatus } from './useBackendStatus.js';

export function BackendStatus() {
  const status = useBackendStatus();

  return (
    <p role="status" className={`${styles.status} ${styles[status.state]}`}>
      <span className={styles.indicator} aria-hidden="true" />
      {status.state === 'checking' && 'Verificando conexão com o backend…'}
      {status.state === 'online' &&
        `Backend conectado — resposta: "${status.message}"`}
      {status.state === 'offline' &&
        'Não foi possível conectar ao backend. Verifique se ele está rodando.'}
    </p>
  );
}
