// Quem está usando o ERP e em que loja: o topo da moldura mostra estes dados
// em todas as páginas.

export interface Store {
  id: string;
  name: string; // ex.: "Loja Principal - Centro"
}

export interface User {
  name: string; // ex.: "Sergio"
  role: string; // perfil, como aparece no topo: "Administrador"
}

export interface WorkSession {
  user: User;
  stores: Store[];
}
