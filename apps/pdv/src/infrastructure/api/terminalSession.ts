import type { TerminalSession } from '../../domain/terminal/terminalSession.types.js';

// PROVISÓRIO até existirem login do operador e sessão de caixa (terminal,
// turno e caixa aberto). Os textos são os do Figma. Contrato esperado (back):
// GET /api/v1/me → { name, registration } e
// GET /api/v1/cash-sessions/current → { store, terminal, shift, status }.
// Para apagar: trocar esta constante por um adaptador que leia essas rotas e
// usá-lo no useTerminalSession; as telas não mudam.
//
// O Figma mostra "Operador Carlos" no topo e "Sérgio (Balcão)" no cupom; aqui
// o mesmo operador vale nos dois lugares até o PO decidir.
export const TERMINAL_SESSION: TerminalSession = {
  storeBrand: 'Loja ES',
  storeName: 'Loja Principal - Centro',
  terminalLabel: 'TERMINAL #01',
  registerStatus: 'Caixa Aberto',
  shiftLabel: 'Turno 01',
  operatorName: 'Carlos',
  operatorRegistration: '#4409',
};
