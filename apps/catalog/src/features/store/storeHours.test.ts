import { describe, expect, it } from 'vitest';
import { getMapsUrl } from './mapsUrl.js';
import { formatHour, formatServiceHours } from './storeHours.js';

function day(weekday: number, opensAt = '09:00', closesAt = '18:00') {
  return { weekday, opensAt, closesAt };
}

describe('formatHour', () => {
  it.each([
    ['18:00', '18h'],
    ['09:00', '09h'],
    ['18:30', '18h30'],
  ])('%s vira %s', (time, expected) => {
    expect(formatHour(time)).toBe(expected);
  });
});

describe('formatServiceHours', () => {
  it('junta os dias seguidos com o mesmo horário', () => {
    expect(formatServiceHours([1, 2, 3, 4, 5, 6].map((d) => day(d)))).toBe(
      'Segunda a Sábado das 09h às 18h',
    );
  });

  it('separa o dia com outro horário e põe o domingo no fim', () => {
    expect(
      formatServiceHours([
        day(0, '10:00', '14:00'),
        ...[1, 2, 3, 4, 5].map((d) => day(d)),
        day(6, '09:00', '13:00'),
      ]),
    ).toBe(
      'Segunda a Sexta das 09h às 18h; Sábado das 09h às 13h; Domingo das 10h às 14h',
    );
  });

  it('não junta dias com um dia fechado no meio', () => {
    expect(formatServiceHours([day(1), day(2), day(4)])).toBe(
      'Segunda e Terça das 09h às 18h; Quinta das 09h às 18h',
    );
  });

  it('null sem nenhum dia de atendimento', () => {
    expect(formatServiceHours([])).toBeNull();
  });
});

describe('getMapsUrl', () => {
  it('busca o endereço codificado no Google Maps', () => {
    expect(getMapsUrl('Rua A, 1 - Centro & Cia')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Rua%20A%2C%201%20-%20Centro%20%26%20Cia',
    );
  });
});
