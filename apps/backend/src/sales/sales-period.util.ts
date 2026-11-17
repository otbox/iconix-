import { BadRequestException } from '@nestjs/common';
import { STORE_TIME_ZONE, storeDateKey } from '../stock/store-date.util.js';

/** Intervalo [start, end) de soldAt que cobre os dias pedidos. */
export type SalesPeriod = { start: Date; end: Date };

/** Diferença do fuso da loja para o UTC naquele instante, em minutos. */
function storeOffsetMinutes(instant: Date): number {
  const name =
    new Intl.DateTimeFormat('en-US', {
      timeZone: STORE_TIME_ZONE,
      timeZoneName: 'longOffset',
    })
      .formatToParts(instant)
      .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === '-' ? -minutes : minutes;
}

/** Instante em que o dia AAAA-MM-DD começa no fuso da loja. */
export function storeDayStart(dateKey: string): Date {
  const utcMidnight = new Date(`${dateKey}T00:00:00Z`);
  return new Date(
    utcMidnight.getTime() - storeOffsetMinutes(utcMidnight) * 60_000,
  );
}

function nextDateKey(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Período do histórico de vendas: from e to são dias da loja (AAAA-MM-DD),
 * os dois inclusivos. Sem um deles, vale o outro; sem os dois, hoje.
 */
export function resolveSalesPeriod(
  from?: string,
  to?: string,
  now: Date = new Date(),
): SalesPeriod {
  const today = storeDateKey(now);
  const first = from ?? to ?? today;
  const last = to ?? from ?? today;
  if (first > last) {
    throw new BadRequestException('from não pode ser depois de to.');
  }
  return {
    start: storeDayStart(first),
    end: storeDayStart(nextDateKey(last)),
  };
}
