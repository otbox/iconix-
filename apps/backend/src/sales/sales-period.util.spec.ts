import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { resolveSalesDays, resolveSalesPeriod } from './sales-period.util.js';

// 17/11/2026, 01:30 em São Paulo (UTC−3): ainda é dia 17 na loja, mesmo
// que no UTC já passe das 4h.
const NOW = new Date('2026-11-17T04:30:00Z');

describe('resolveSalesPeriod', () => {
  it('sem datas, cobre o dia de hoje da loja inteiro', () => {
    expect(resolveSalesPeriod(undefined, undefined, NOW)).toEqual({
      start: new Date('2026-11-17T03:00:00Z'),
      end: new Date('2026-11-18T03:00:00Z'),
    });
  });

  it('usa a meia-noite da loja de hoje, não a do UTC, logo depois dela', () => {
    // 00:10 do dia 18 na loja é 03:10 no UTC.
    const justAfterMidnight = new Date('2026-11-18T03:10:00Z');
    expect(resolveSalesPeriod(undefined, undefined, justAfterMidnight)).toEqual(
      {
        start: new Date('2026-11-18T03:00:00Z'),
        end: new Date('2026-11-19T03:00:00Z'),
      },
    );
  });

  it('inclui o dia de from e o de to inteiros', () => {
    expect(resolveSalesPeriod('2026-11-01', '2026-11-02', NOW)).toEqual({
      start: new Date('2026-11-01T03:00:00Z'),
      end: new Date('2026-11-03T03:00:00Z'),
    });
  });

  it('com uma data só, cobre aquele dia', () => {
    const oneDay = {
      start: new Date('2026-10-31T03:00:00Z'),
      end: new Date('2026-11-01T03:00:00Z'),
    };
    expect(resolveSalesPeriod('2026-10-31', undefined, NOW)).toEqual(oneDay);
    expect(resolveSalesPeriod(undefined, '2026-10-31', NOW)).toEqual(oneDay);
  });

  it('atravessa a virada de mês e de ano', () => {
    expect(resolveSalesPeriod('2025-12-31', '2025-12-31', NOW).end).toEqual(
      new Date('2026-01-01T03:00:00Z'),
    );
  });

  it('recusa from depois de to com 400', () => {
    expect(() => resolveSalesPeriod('2026-11-10', '2026-11-01', NOW)).toThrow(
      BadRequestException,
    );
  });
});

describe('resolveSalesDays', () => {
  it('sem datas, devolve hoje da loja nas duas pontas', () => {
    expect(resolveSalesDays(undefined, undefined, NOW)).toEqual({
      from: '2026-11-17',
      to: '2026-11-17',
    });
  });

  it('com uma data só, repete a mesma nas duas pontas', () => {
    expect(resolveSalesDays('2026-11-10', undefined, NOW)).toEqual({
      from: '2026-11-10',
      to: '2026-11-10',
    });
  });

  it('recusa from depois de to com 400', () => {
    expect(() => resolveSalesDays('2026-11-10', '2026-11-01', NOW)).toThrow(
      BadRequestException,
    );
  });
});
