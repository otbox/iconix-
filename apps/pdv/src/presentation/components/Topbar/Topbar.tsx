import { TERMINAL_SESSION } from '../../../infrastructure/api/terminalSession.js';
import type { ShortcutKey } from '../../navigation.js';
import { IconStore, IconSync, IconUser } from '../icons.js';
import styles from './Topbar.module.css';

type TopbarProps = {
  pendingCount: number;
  localApiAvailable: boolean;
  /** Os chips F2 e F4 fazem o mesmo que as teclas. */
  onShortcut: (key: ShortcutKey) => void;
};

export function Topbar({
  pendingCount,
  localApiAvailable,
  onShortcut,
}: TopbarProps) {
  const session = TERMINAL_SESSION;
  const pendingLabel = `${pendingCount} ${pendingCount === 1 ? 'pendente' : 'pendentes'}`;

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <span className={styles.store}>
          <IconStore size={18} />
          {session.storeName}
        </span>
        <span
          className={styles.pending}
          title="Vendas ainda não enviadas ao sistema central"
        >
          <IconSync size={16} />
          {pendingLabel}
          <span className={styles.dot} aria-hidden="true" />
        </span>
        {!localApiAvailable && (
          <span
            className={styles.apiWarning}
            title="A pdv-local-api não respondeu. As vendas novas ficam guardadas só neste navegador."
          >
            API local fora do ar: vendas só neste computador
          </span>
        )}
      </div>

      <div className={styles.right}>
        <div className={styles.shortcuts}>
          <button
            type="button"
            className={styles.shortcut}
            onClick={() => onShortcut('F2')}
          >
            <span className={styles.shortcutKey}>F2</span> Catálogo
          </button>
          <button
            type="button"
            className={styles.shortcut}
            onClick={() => onShortcut('F4')}
          >
            <span className={styles.shortcutKey}>F4</span> Pagamento
          </button>
        </div>
        <div className={styles.operator}>
          <div className={styles.operatorText}>
            <span className={styles.operatorName}>
              Operador {session.operatorName}
            </span>
            <span className={styles.operatorId}>
              Matrícula: {session.operatorRegistration}
            </span>
          </div>
          <span className={styles.avatar} aria-hidden="true">
            <IconUser size={18} />
          </span>
        </div>
      </div>
    </header>
  );
}
