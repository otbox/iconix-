import type { TerminalSession } from '../../../domain/terminal/terminalSession.types.js';
import { LAYOUT_OPTIONS } from '../../layoutOptions.js';
import type { ShortcutKey } from '../../navigation.js';
import {
  IconCloudOff,
  IconCloudUpload,
  IconStore,
  IconSync,
  IconUser,
} from '../icons.js';
import styles from './Topbar.module.css';

type TopbarProps = {
  session: TerminalSession;
  pendingCount: number;
  localApiAvailable: boolean;
  /** Os chips F2 e F4 fazem o mesmo que as teclas. */
  onShortcut: (key: ShortcutKey) => void;
  onResendPending: () => void;
  resending: boolean;
};

export function Topbar({
  session,
  pendingCount,
  localApiAvailable,
  onShortcut,
  onResendPending,
  resending,
}: TopbarProps) {
  const pendingLabel = `${pendingCount} ${pendingCount === 1 ? 'pendente' : 'pendentes'}`;

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <span className={styles.store} title={session.storeName}>
          <IconStore size={18} />
          <span className={styles.storeName}>{session.storeName}</span>
        </span>
        <span
          className={styles.pending}
          title="Vendas ainda não enviadas ao sistema central"
        >
          <IconSync size={16} />
          {pendingLabel}
          <span className={styles.dot} aria-hidden="true" />
        </span>
        {(pendingCount > 0 || resending) && (
          <button
            type="button"
            className={styles.resend}
            onClick={onResendPending}
            disabled={resending}
            title="Reenviar as vendas pendentes ao sistema central"
          >
            <IconCloudUpload size={16} />
            <span className={styles.resendText}>
              {resending ? 'Reenviando…' : 'Reenviar pendentes'}
            </span>
          </button>
        )}
        {!localApiAvailable && (
          <span
            className={styles.apiWarning}
            title="O serviço local do caixa não respondeu. As vendas novas ficam guardadas à parte, só neste computador."
          >
            <IconCloudOff size={16} />
            <span className={styles.apiWarningText}>
              Serviço local fora do ar: vendas só neste computador
            </span>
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
        <div
          className={styles.operator}
          title={
            LAYOUT_OPTIONS.showOperatorRegistration
              ? `Operador ${session.operatorName} • Matrícula ${session.operatorRegistration}`
              : `Operador ${session.operatorName}`
          }
        >
          <div className={styles.operatorText}>
            <span className={styles.operatorName}>
              Operador {session.operatorName}
            </span>
            {LAYOUT_OPTIONS.showOperatorRegistration && (
              <span className={styles.operatorId}>
                Matrícula: {session.operatorRegistration}
              </span>
            )}
          </div>
          <span className={styles.avatar} aria-hidden="true">
            <IconUser size={18} />
          </span>
        </div>
      </div>
    </header>
  );
}
