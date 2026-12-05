import type { OpeningHours } from './api/storeApi.js';

// Semana como a loja fala, de segunda a domingo.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_NAMES = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];

/** "18:00" → "18h"; "18:30" → "18h30". */
export function formatHour(time: string): string {
  const [hours, minutes] = time.split(':');
  return minutes === '00' ? `${hours}h` : `${hours}h${minutes}`;
}

function describeDays(weekdays: number[]): string {
  const first = WEEKDAY_NAMES[weekdays[0]];
  const last = WEEKDAY_NAMES[weekdays[weekdays.length - 1]];
  if (weekdays.length === 1) return first;
  if (weekdays.length === 2) return `${first} e ${last}`;
  return `${first} a ${last}`;
}

/**
 * Horário de atendimento por extenso, juntando os dias seguidos com o mesmo
 * horário: "Segunda a Sábado das 09h às 18h". null quando a loja não tem dia
 * de atendimento.
 */
export function formatServiceHours(
  openingHours: OpeningHours[],
): string | null {
  const byWeekday = new Map(openingHours.map((day) => [day.weekday, day]));
  const groups: { weekdays: number[]; opensAt: string; closesAt: string }[] =
    [];
  let previousWeekday: number | null = null;

  for (const weekday of WEEK_ORDER) {
    const day = byWeekday.get(weekday);
    if (!day) {
      previousWeekday = null;
      continue;
    }
    const current = groups.at(-1);
    if (
      current &&
      previousWeekday !== null &&
      current.opensAt === day.opensAt &&
      current.closesAt === day.closesAt
    ) {
      current.weekdays.push(weekday);
    } else {
      groups.push({
        weekdays: [weekday],
        opensAt: day.opensAt,
        closesAt: day.closesAt,
      });
    }
    previousWeekday = weekday;
  }

  if (groups.length === 0) return null;
  return groups
    .map(
      ({ weekdays, opensAt, closesAt }) =>
        `${describeDays(weekdays)} das ${formatHour(opensAt)} às ${formatHour(closesAt)}`,
    )
    .join('; ');
}
