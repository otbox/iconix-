import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { FiadoDueSummary } from '../../../domain/fiado/fiado.types.js';
import {
  hasDueFiados,
  summarizeDueFiados,
} from '../../../domain/fiado/fiadoDue.js';
import { fetchFiados } from '../../../infrastructure/api/fiadoApi.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { formatCurrency } from '../../pages/ProductsPage/productFormat.js';
import { IconClose } from '../Sidebar/SidebarIcons.js';
import styles from './FiadoDueAlert.module.css';

type FiadoDueAlertProps = {
  onDismiss: () => void;
};

function describe(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

// Destaque ao abrir o ERP (#296): os fiados que vencem hoje e os atrasados,
// com o link para a lista. Some sozinho quando não há nada a cobrar, e
// também quando o backend não responde: o aviso não atrapalha a tela.
export function FiadoDueAlert({ onDismiss }: FiadoDueAlertProps) {
  const [summary, setSummary] = useState<FiadoDueSummary | null>(null);

  useEffect(() => {
    let active = true;
    fetchFiados('pending')
      .then((fiados) => {
        if (active) setSummary(summarizeDueFiados(fiados));
      })
      .catch(() => {
        // Sem destaque: a tela Fiado mostra o erro a quem for até ela.
      });
    return () => {
      active = false;
    };
  }, []);

  if (!summary || !hasDueFiados(summary)) return null;

  return (
    <aside className={styles.alert} aria-label="Fiados para cobrar">
      <div className={styles.text}>
        <p className={styles.title}>Fiado para cobrar</p>
        <ul className={styles.groups}>
          {summary.overdueCount > 0 && (
            <li className={styles.overdue}>
              {describe(summary.overdueCount, 'atrasado', 'atrasados')} (
              {formatCurrency(summary.overdueAmount)})
            </li>
          )}
          {summary.dueTodayCount > 0 && (
            <li>
              {describe(summary.dueTodayCount, 'vence hoje', 'vencem hoje')} (
              {formatCurrency(summary.dueTodayAmount)})
            </li>
          )}
        </ul>
      </div>
      <Link to={ROUTE_PATHS.fiado} className={styles.link}>
        Ver fiados
      </Link>
      <button
        type="button"
        className={styles.close}
        onClick={onDismiss}
        aria-label="Fechar aviso de fiado"
      >
        <IconClose />
      </button>
    </aside>
  );
}
