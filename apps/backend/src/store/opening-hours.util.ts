// Horário de funcionamento da loja e as contas de "aberta agora". O relógio
// é o da loja (America/Sao_Paulo), não o do servidor, que costuma rodar em
// UTC e trocaria o dia e a hora à noite.
const STORE_TIME_ZONE = 'America/Sao_Paulo';

/** "HH:MM" de 00:00 a 23:59. */
export const TIME_OF_DAY_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Um dia de atendimento. Dia que não aparece na lista = loja fechada. */
export interface OpeningHours {
  /** 0 = domingo … 6 = sábado (como o Date.getDay). */
  weekday: number;
  /** Abertura, "HH:MM". */
  opensAt: string;
  /** Fechamento, "HH:MM", depois da abertura (sem atravessar a meia-noite). */
  closesAt: string;
}

export interface StoreClock {
  weekday: number;
  /** Minutos desde a meia-noite, no horário da loja. */
  minutes: number;
}

const WEEKDAY_BY_SHORT_NAME: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const clockFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: STORE_TIME_ZONE,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Dia da semana e hora no relógio da loja. */
export function getStoreClock(date: Date): StoreClock {
  const parts = Object.fromEntries(
    clockFormat.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return {
    weekday: WEEKDAY_BY_SHORT_NAME[parts.weekday],
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export interface TodayHours {
  /** Se a loja está aberta neste instante. */
  isOpen: boolean;
  /** Horário de hoje, ou null quando hoje não tem atendimento. */
  today: OpeningHours | null;
}

// Aberta da abertura (inclusive) até o fechamento (exclusive): às 18:00 de
// um dia que fecha às 18:00 a loja já está fechada.
export function getTodayHours(
  openingHours: OpeningHours[],
  now: Date,
): TodayHours {
  const clock = getStoreClock(now);
  const today =
    openingHours.find(({ weekday }) => weekday === clock.weekday) ?? null;
  const isOpen =
    today !== null &&
    clock.minutes >= timeToMinutes(today.opensAt) &&
    clock.minutes < timeToMinutes(today.closesAt);
  return { isOpen, today };
}

/** Motivo para recusar a tabela de horários, ou null quando ela é válida. */
export function findOpeningHoursError(
  openingHours: OpeningHours[],
): string | null {
  const seen = new Set<number>();
  for (const { weekday, opensAt, closesAt } of openingHours) {
    if (seen.has(weekday)) {
      return 'Cada dia da semana pode aparecer uma vez só no horário.';
    }
    seen.add(weekday);
    if (timeToMinutes(closesAt) <= timeToMinutes(opensAt)) {
      return 'O fechamento precisa ser depois da abertura.';
    }
  }
  return null;
}

/** Os dias de atendimento em ordem, de domingo a sábado. */
export function sortOpeningHours(openingHours: OpeningHours[]): OpeningHours[] {
  return [...openingHours]
    .map(({ weekday, opensAt, closesAt }) => ({ weekday, opensAt, closesAt }))
    .sort((first, second) => first.weekday - second.weekday);
}
