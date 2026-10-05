// PROVISÓRIO: datas dos exemplos do Figma. Apagar junto com a pasta
// provisional/ (ver o README do ERP, seção "Dados provisórios").

/** Uma data fixa ("28/05/2024") ou relativa ao dia de hoje ("Ontem, 16:20"). */
export type ExampleDate = string | { daysAgo: number; time: string };

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** "AAAA-MM-DD" no fuso do navegador, que é o dia que a pessoa vê. */
export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Data e hora locais em ISO, sem fuso ("2024-05-28T10:00:00"). O "Hoje,
 * 07:45" do Figma continua sendo hoje em qualquer dia em que o ERP abrir.
 */
export function resolveExampleDate(date: ExampleDate, now: Date): string {
  if (typeof date === 'string') return date;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  day.setDate(day.getDate() - date.daysAgo);
  return `${toLocalDateKey(day)}T${date.time}:00`;
}
