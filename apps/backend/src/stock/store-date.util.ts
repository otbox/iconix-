// "Hoje" do estoque é o dia da loja, não o do servidor (que costuma rodar em
// UTC e trocaria o dia à noite).
export const STORE_TIME_ZONE = 'America/Sao_Paulo';

/** Dia da loja no formato AAAA-MM-DD. */
export function storeDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: STORE_TIME_ZONE,
  }).format(date);
}
