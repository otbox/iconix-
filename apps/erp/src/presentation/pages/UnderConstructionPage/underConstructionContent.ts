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
  settings: {
    title: 'Configurações',
    summary: 'Os dados da loja e de quem usa o ERP.',
    planned: [
      'Dados das lojas',
      'Usuários do ERP, com o perfil e as permissões de cada um',
      'Impressora de etiquetas e leitor de código de barras',
    ],
    dependsOn: ['Login dos usuários e cadastro de lojas no backend'],
  },
} satisfies Record<string, UnderConstructionContent>;
