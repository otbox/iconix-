import type { CashSessionStatus } from './session.types.js';

// Textos da moldura no formato do Figma: "Caixa Aberto", "1 pendente".

export function describeCashSessionStatus(status: CashSessionStatus): string {
  return status === 'open' ? 'Caixa Aberto' : 'Caixa Fechado';
}

// Sem pendências, o topo diz que está tudo enviado em vez de "0 pendentes".
export function describePendingSales(count: number): string {
  if (count <= 0) return 'Sincronizado';
  return count === 1 ? '1 pendente' : `${count} pendentes`;
}
