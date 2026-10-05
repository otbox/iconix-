export interface UnderConstructionContent {
  title: string;
  summary: string;
  planned: string[];
  dependsOn: string[];
}

// O que cada item do menu ainda sem tela vai ter e do que depende. Quando a
// tela entrar, a rota em routes.tsx passa a apontar para ela e o texto daqui
// pode ser apagado.
export const UNDER_CONSTRUCTION = {
  pointOfSale: {
    title: 'Caixa PDV',
    summary:
      'O caixa funciona no app PDV, no computador do balcão. Aqui no ERP ficará o resumo do caixa de cada terminal.',
    planned: [
      'Terminais da loja, com o caixa aberto ou fechado e o operador',
      'Vendas do turno que ainda não foram enviadas',
    ],
    dependsOn: [
      'App PDV com a venda de vários itens, mesmo sem internet',
      'Envio das vendas do PDV para o backend',
    ],
  },
  salesHistory: {
    title: 'Histórico de Vendas',
    summary:
      'A lista das vendas feitas nos caixas da loja, para consultar e conferir.',
    planned: [
      'Vendas com data, operador, forma de pagamento e total',
      'Filtro por período e pelas vendas ainda não enviadas',
      'Detalhe de cada venda, com os itens do cupom',
    ],
    dependsOn: [
      'Rotas de vendas no backend (hoje as vendas ficam só no computador do caixa)',
    ],
  },
  stock: {
    title: 'Gestão & Estoque',
    summary:
      'O estoque de cada produto, com as entradas, os ajustes e o balanço.',
    planned: [
      'Estoque atual, mínimo e ideal de cada produto, com os críticos em destaque',
      'Entrada por nota fiscal, ajuste manual e balanço',
      'Histórico de movimentações',
    ],
    dependsOn: [
      'Tela de estoque do ERP, que é a próxima entrega',
      'Rotas de estoque e movimentações no backend',
    ],
  },
  cashRegister: {
    title: 'Fechamento de Caixa',
    summary:
      'A conferência do caixa no fim de cada turno, com o que entrou e saiu.',
    planned: [
      'Total do turno por forma de pagamento',
      'Sangrias e suprimentos',
      'Diferença entre o contado e o esperado, com o relatório do turno',
    ],
    dependsOn: [
      'Turno e estado do caixa no backend (ex.: GET /api/v1/cash-sessions/current)',
      'Vendas do PDV enviadas ao backend',
    ],
  },
  settings: {
    title: 'Configurações',
    summary: 'Os dados da loja, dos terminais e de quem usa o sistema.',
    planned: [
      'Dados das lojas e dos terminais de caixa',
      'Operadores, com matrícula e permissões',
      'Impressora de etiquetas e leitor de código de barras',
    ],
    dependsOn: ['Login do operador e cadastro de lojas e terminais no backend'],
  },
} satisfies Record<string, UnderConstructionContent>;
