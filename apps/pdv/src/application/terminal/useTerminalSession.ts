import type { TerminalSession } from '../../domain/terminal/terminalSession.types.js';
import { TERMINAL_SESSION } from '../../infrastructure/api/terminalSession.js';

/**
 * Loja, terminal, turno e operador do caixa. PROVISÓRIO: devolve os dados
 * fixos do Figma. Quando o back tiver login e sessão de caixa, este hook passa
 * a ler essas rotas pelo adaptador da infraestrutura e as telas não mudam.
 */
export function useTerminalSession(): TerminalSession {
  return TERMINAL_SESSION;
}
