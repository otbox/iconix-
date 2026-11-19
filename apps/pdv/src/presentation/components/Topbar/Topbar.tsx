import type { Operator } from '../../../domain/terminal/operator.types.js';
import type { TerminalSession } from '../../../domain/terminal/terminalSession.types.js';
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
  /** null enquanto ninguém se identificou: o F4 não finaliza a venda. */
  operator: Operator | null;
  /** "Trocar operador" (F10): abre a lista de operadores. */
  onChangeOperator: () => void;
  pendingCount: number;
  localApiAvailable: boolean;
  /** Os chips F2 e F4 fazem o mesmo que as teclas. */
  onShortcut: (key: ShortcutKey) => void;
  onResendPending: () => void;
  resending: boolean;
};

export function Topbar({
  session,
  operator,
  onChangeOperator,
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
        <button
          type="button"
          className={`${styles.operator}${operator ? '' : ` ${styles.operatorMissing}`}`}
          onClick={onChangeOperator}
          title={
            operator
              ? `Operador ${operator.name}: trocar operador (F10)`
              : 'Identificar o operador do caixa (F10)'
          }
        >
          <span className={styles.operatorText}>
            <span className={styles.operatorName}>
              {operator ? `Operador ${operator.name}` : 'Sem operador'}
            </span>
            <span className={styles.operatorId}>
              <span className={styles.shortcutKey}>F10</span>{' '}
              {operator ? 'Trocar operador' : 'Identificar operador'}
            </span>
          </span>
          <span className={styles.avatar} aria-hidden="true">
            <IconUser size={18} />
          </span>
        </button>
      </div>
    </header>
  );
}
