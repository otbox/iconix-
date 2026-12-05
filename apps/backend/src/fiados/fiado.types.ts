// Situação gravada do fiado: pendente até o cliente pagar.
export const FIADO_STATUSES = ['pending', 'paid'] as const;
export type FiadoStatus = (typeof FIADO_STATUSES)[number];

// Filtros da lista. "dueToday" e "overdue" olham só os pendentes: um fiado
// pago não vence nem atrasa.
export const FIADO_FILTERS = [
  'pending',
  'dueToday',
  'overdue',
  'paid',
] as const;
export type FiadoFilter = (typeof FIADO_FILTERS)[number];
