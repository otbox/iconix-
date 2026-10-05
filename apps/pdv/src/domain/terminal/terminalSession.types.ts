// Loja, terminal, turno e operador do caixa: o que o menu lateral, o topo e o
// cupom mostram.
export type TerminalSession = {
  /** Marca da loja, ex.: "Loja ES". */
  storeBrand: string;
  /** Unidade, ex.: "Loja Principal - Centro". */
  storeName: string;
  terminalLabel: string;
  registerStatus: string;
  shiftLabel: string;
  operatorName: string;
  /** Matrícula com o "#", ex.: "#4409". */
  operatorRegistration: string;
};
