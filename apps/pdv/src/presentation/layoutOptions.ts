// Versão simplificada do caixa (US-16, #187): o v2 do Figma tem as duas
// versões (os frames de desktop com o menu completo, o cartão do turno e a
// matrícula; os frames "Caixa" sem eles). Cada escolha fica aqui até o PO
// fechar a lista de ações (task [UX] #186); as telas só leem estas opções.
export type LayoutOptions = {
  /**
   * false (padrão): o menu só mostra as seções que já abrem tela pronta.
   * true: as seções do menu ainda sem tela aparecem e abrem "Em construção".
   */
  showSectionsUnderConstruction: boolean;
  /**
   * Linha "Caixa Aberto • Turno 01" no cartão do terminal. Fica escondida:
   * ainda não existe sessão de caixa e o texto é o provisório do Figma.
   */
  showRegisterAndShift: boolean;
  /** "Matrícula: #4409" abaixo do operador, no topo. */
  showOperatorRegistration: boolean;
};

export const LAYOUT_OPTIONS: LayoutOptions = {
  showSectionsUnderConstruction: false,
  showRegisterAndShift: false,
  showOperatorRegistration: false,
};
