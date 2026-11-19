// Quem opera o caixa (#169/#172). PROVISÓRIO: escolha numa lista, sem senha
// nem PIN (variante "a" da UX #174), até o PO decidir entre lista e login.
export type Operator = {
  /** id do GET /api/v1/operators: vai na venda como `operatorId`. */
  id: string;
  name: string;
};

/** "S" para "Sergio": a letra do cartão do operador, como no Figma. */
export function operatorInitial(name: string): string {
  return name.trim().charAt(0).toLocaleUpperCase('pt-BR') || '?';
}
