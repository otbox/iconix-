// Fiado anotado no ERP, como o backend devolve em GET /api/v1/fiados
// (infrastructure/api/fiadoApi.ts). Espelha
// apps/backend/src/fiados/dto/fiado-response.dto.ts: mudou um, mude o outro.

export type FiadoStatus = 'pending' | 'paid';

export interface Fiado {
  id: string;
  customerName: string;
  /** Em centavos. */
  amount: number;
  /** Data prevista do pagamento, "AAAA-MM-DD". */
  dueDate: string;
  note: string | null;
  status: FiadoStatus;
  /** ISO 8601; null enquanto pendente. */
  paidAt: string | null;
  createdAt: string;
  /** Pendente e vence hoje (dia da loja, calculado pelo backend). */
  dueToday: boolean;
  /** Pendente e a data prevista já passou. */
  overdue: boolean;
}

/** O que o formulário "Anotar fiado" envia. */
export interface NewFiado {
  customerName: string;
  amount: number;
  dueDate: string;
  note: string | null;
}

/** Os que pedem atenção: vencem hoje e atrasados, com a soma de cada grupo. */
export interface FiadoDueSummary {
  dueTodayCount: number;
  dueTodayAmount: number;
  overdueCount: number;
  overdueAmount: number;
}
