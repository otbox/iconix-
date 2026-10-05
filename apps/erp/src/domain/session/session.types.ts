// Quem está trabalhando e onde: a moldura do ERP (topo e menu lateral) mostra
// estes dados em todas as páginas.

export interface Store {
  id: string;
  name: string; // ex.: "Loja Principal - Centro"
}

export interface Operator {
  name: string; // ex.: "Carlos"
  registration: string; // matrícula, sem o "#": "4409"
}

export type CashSessionStatus = 'open' | 'closed';

export interface CashSession {
  terminal: string; // "01"
  shift: string; // turno: "01"
  status: CashSessionStatus;
  // Vendas do PDV deste terminal ainda não enviadas ao backend.
  pendingSales: number;
}

export interface WorkSession {
  operator: Operator;
  stores: Store[];
  cashSession: CashSession;
}
