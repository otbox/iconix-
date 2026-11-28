import { ValidateBy, type ValidationOptions } from 'class-validator';

// Dia no formato AAAA-MM-DD, como os filtros de período mandam na query.
const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** AAAA-MM-DD que existe no calendário: "2026-02-30" não passa. */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = DATE_KEY.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Valida um dia AAAA-MM-DD de verdade (o @Matches aceitaria 2026-13-45). */
export function IsDateKey(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isDateKey',
      validator: {
        validate: (value) => isDateKey(value),
        defaultMessage: (args) =>
          `${args?.property ?? 'data'} precisa ser uma data AAAA-MM-DD válida.`,
      },
    },
    options,
  );
}
