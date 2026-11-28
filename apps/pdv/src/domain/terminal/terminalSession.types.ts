// Loja, terminal e turno do caixa: o que o menu lateral, o topo e o cupom
// mostram. O operador é escolhido numa lista (operator.types.ts, #172).
export type TerminalSession = {
  /** Marca da loja, ex.: "Loja ES". */
  storeBrand: string;
  /** Unidade, ex.: "Loja Principal - Centro". */
  storeName: string;
  terminalLabel: string;
  registerStatus: string;
  shiftLabel: string;
};
