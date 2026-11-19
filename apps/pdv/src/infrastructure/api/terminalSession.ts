import type { TerminalSession } from '../../domain/terminal/terminalSession.types.js';

// PROVISÓRIO até existir a sessão de caixa (terminal, turno e caixa aberto).
// Os textos são os do Figma. Contrato esperado (back):
// GET /api/v1/cash-sessions/current → { store, terminal, shift, status }.
// Para apagar: trocar esta constante por um adaptador que leia essa rota e
// usá-lo no useTerminalSession; as telas não mudam. O operador já vem do
// backend (GET /api/v1/operators, useOperator).
export const TERMINAL_SESSION: TerminalSession = {
  storeBrand: 'Loja ES',
  storeName: 'Loja Principal - Centro',
  terminalLabel: 'TERMINAL #01',
  registerStatus: 'Caixa Aberto',
  shiftLabel: 'Turno 01',
};
