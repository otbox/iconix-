import styles from './SessionLoading.module.css';

// Enquanto o ERP confere o cookie de refresh: nem a moldura nem o login
// aparecem antes de saber se a pessoa já está logada.
export function SessionLoading() {
  return (
    <div className={styles.root} role="status">
      Carregando…
    </div>
  );
}
