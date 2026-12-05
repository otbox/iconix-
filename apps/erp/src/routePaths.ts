// Na ordem do menu lateral.
export const ROUTE_PATHS = {
  // Início: o painel de vendas.
  home: '/',
  products: '/produtos',
  stock: '/estoque',
  salesHistory: '/historico-de-vendas',
  // Fora do menu lateral: atalho no topo de Produtos & Preços.
  categoryOrder: '/categorias',
  fiado: '/fiado',
  // Fora da moldura e do menu lateral.
  login: '/login',
} as const;

// Telas de caixa que vieram da moldura do Figma e saíram do ERP (o caixa é o
// app PDV). Um link antigo para elas cai em Produtos & Preços.
// O Histórico de Vendas voltou como tela de gestão (US-13).
export const REMOVED_CASHIER_PATHS = [
  '/caixa-pdv',
  '/fechamento-de-caixa',
] as const;
