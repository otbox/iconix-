import { describe, expect, it } from 'vitest';
import {
  findOpeningHoursError,
  getStoreClock,
  getTodayHours,
  sortOpeningHours,
} from './opening-hours.util.js';

// Segunda a sábado das 09:00 às 18:00; domingo fechado.
const MONDAY_TO_SATURDAY = [1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  opensAt: '09:00',
  closesAt: '18:00',
}));

// Horários de São Paulo (UTC-3, sem horário de verão desde 2019).
function saoPaulo(isoLocal: string): Date {
  return new Date(`${isoLocal}-03:00`);
}

describe('getStoreClock', () => {
  it('usa o dia e a hora da loja, não os do servidor (UTC)', () => {
    // 01:30 de terça em UTC ainda é 22:30 de segunda em São Paulo.
    expect(getStoreClock(new Date('2026-11-17T01:30:00Z'))).toEqual({
      weekday: 1,
      minutes: 22 * 60 + 30,
    });
  });
});

describe('getTodayHours', () => {
  it('aberta no expediente, com o horário de hoje (quarta 10:15)', () => {
    expect(
      getTodayHours(MONDAY_TO_SATURDAY, saoPaulo('2026-11-18T10:15:00')),
    ).toEqual({
      isOpen: true,
      today: { weekday: 3, opensAt: '09:00', closesAt: '18:00' },
    });
  });

  it('aberta já no minuto da abertura', () => {
    expect(
      getTodayHours(MONDAY_TO_SATURDAY, saoPaulo('2026-11-18T09:00:00')).isOpen,
    ).toBe(true);
  });

  it.each([
    ['antes de abrir', '2026-11-18T08:59:00'],
    ['no minuto do fechamento', '2026-11-18T18:00:00'],
    ['depois de fechar', '2026-11-18T18:30:00'],
  ])('fechada %s, mas com o horário de hoje', (_, at) => {
    expect(getTodayHours(MONDAY_TO_SATURDAY, saoPaulo(at))).toEqual({
      isOpen: false,
      today: { weekday: 3, opensAt: '09:00', closesAt: '18:00' },
    });
  });

  it('fechada e sem horário no dia sem atendimento (domingo)', () => {
    expect(
      getTodayHours(MONDAY_TO_SATURDAY, saoPaulo('2026-11-22T11:00:00')),
    ).toEqual({ isOpen: false, today: null });
  });

  it('fechada todos os dias com a tabela vazia', () => {
    expect(getTodayHours([], saoPaulo('2026-11-18T10:00:00'))).toEqual({
      isOpen: false,
      today: null,
    });
  });
});

describe('findOpeningHoursError', () => {
  it('aceita a tabela de segunda a sábado', () => {
    expect(findOpeningHoursError(MONDAY_TO_SATURDAY)).toBeNull();
  });

  it.each([
    ['fechamento antes da abertura', '18:00', '09:00'],
    ['fechamento igual à abertura', '09:00', '09:00'],
  ])('recusa %s', (_, opensAt, closesAt) => {
    expect(findOpeningHoursError([{ weekday: 1, opensAt, closesAt }])).toBe(
      'O fechamento precisa ser depois da abertura.',
    );
  });

  it('recusa o mesmo dia duas vezes', () => {
    expect(
      findOpeningHoursError([
        { weekday: 1, opensAt: '09:00', closesAt: '12:00' },
        { weekday: 1, opensAt: '13:00', closesAt: '18:00' },
      ]),
    ).toBe('Cada dia da semana pode aparecer uma vez só no horário.');
  });
});

describe('sortOpeningHours', () => {
  it('ordena de domingo a sábado sem mudar a lista recebida', () => {
    const received = [
      { weekday: 6, opensAt: '09:00', closesAt: '13:00' },
      { weekday: 0, opensAt: '10:00', closesAt: '14:00' },
    ];

    expect(sortOpeningHours(received).map(({ weekday }) => weekday)).toEqual([
      0, 6,
    ]);
    expect(received[0].weekday).toBe(6);
  });
});
