import type { TerminalSession } from '../../domain/terminal/terminalSession.types.js';
import { TERMINAL_SESSION } from '../../infrastructure/api/terminalSession.js';

/**
 * Loja, terminal e turno do caixa. PROVISÓRIO: devolve os dados fixos do
 * Figma. Quando o back tiver sessão de caixa, este hook passa a ler essa rota
 * pelo adaptador da infraestrutura e as telas não mudam. O operador vem do
 * useOperator.
 */
export function useTerminalSession(): TerminalSession {
  return TERMINAL_SESSION;
}
