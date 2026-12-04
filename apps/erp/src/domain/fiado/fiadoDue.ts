import type { Fiado, FiadoDueSummary } from './fiado.types.js';

/** Conta e soma os pendentes que vencem hoje e os atrasados. */
export function summarizeDueFiados(fiados: Fiado[]): FiadoDueSummary {
  const summary: FiadoDueSummary = {
    dueTodayCount: 0,
    dueTodayAmount: 0,
    overdueCount: 0,
    overdueAmount: 0,
  };
  for (const fiado of fiados) {
    if (fiado.status !== 'pending') continue;
    if (fiado.overdue) {
      summary.overdueCount += 1;
      summary.overdueAmount += fiado.amount;
    } else if (fiado.dueToday) {
      summary.dueTodayCount += 1;
      summary.dueTodayAmount += fiado.amount;
    }
  }
  return summary;
}

/** Nada vence hoje nem está atrasado: o destaque não aparece. */
export function hasDueFiados(summary: FiadoDueSummary): boolean {
  return summary.dueTodayCount > 0 || summary.overdueCount > 0;
}
