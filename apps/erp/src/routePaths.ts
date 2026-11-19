// Na ordem do menu lateral.
export const ROUTE_PATHS = {
  home: '/',
  products: '/produtos',
  stock: '/estoque',
  // Fora do menu lateral: atalho no topo de Produtos & Preços.
  categoryOrder: '/categorias',
  // Fora da moldura e do menu lateral.
  login: '/login',
} as const;

// Telas de caixa que vieram da moldura do Figma e saíram do ERP (o caixa é o
// app PDV). Um link antigo para elas cai em Produtos & Preços.
export const REMOVED_CASHIER_PATHS = [
  '/caixa-pdv',
  '/historico-de-vendas',
  '/fechamento-de-caixa',
] as const;
