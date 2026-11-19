import { describe, expect, it } from 'vitest';
import {
  detectPreset,
  isDateKey,
  parseSalesFilters,
  presetPeriod,
  salesFiltersToSearch,
} from './salesFilters.js';

/** Terça-feira, 17/11/2026, 15:00 no fuso do navegador. */
const NOW = new Date(2026, 10, 17, 15, 0);

describe('presetPeriod', () => {
  it('Hoje, 7 dias (com hoje) e Mês (do dia 1 até hoje)', () => {
    expect(presetPeriod('today', NOW)).toEqual({
      from: '2026-11-17',
      to: '2026-11-17',
    });
    expect(presetPeriod('last7', NOW)).toEqual({
      from: '2026-11-11',
      to: '2026-11-17',
    });
    expect(presetPeriod('month', NOW)).toEqual({
      from: '2026-11-01',
      to: '2026-11-17',
    });
  });

  it('7 dias atravessa a virada do mês', () => {
    expect(presetPeriod('last7', new Date(2026, 11, 2)).from).toBe(
      '2026-11-26',
    );
  });
});

describe('detectPreset', () => {
  it('reconhece o atalho e chama o resto de customizado', () => {
    expect(detectPreset(presetPeriod('last7', NOW), NOW)).toBe('last7');
    expect(detectPreset({ from: '2026-10-01', to: '2026-10-31' }, NOW)).toBe(
      'custom',
    );
  });
});

describe('isDateKey', () => {
  it.each([
    ['2026-02-28', true],
    ['2026-02-30', false],
    ['17/11/2026', false],
    ['', false],
  ])('%s → %s', (value, expected) => {
    expect(isDateKey(value)).toBe(expected);
  });
});

describe('parseSalesFilters', () => {
  it('sem nada no endereço, abre em hoje, página 1, todos os produtos', () => {
    expect(parseSalesFilters(new URLSearchParams(), NOW)).toEqual({
      from: '2026-11-17',
      to: '2026-11-17',
      productId: null,
      page: 1,
    });
  });

  it('lê período, produto e página do endereço', () => {
    const params = new URLSearchParams(
      'de=2026-11-01&ate=2026-11-10&produto=cafe&pagina=3',
    );
    expect(parseSalesFilters(params, NOW)).toEqual({
      from: '2026-11-01',
      to: '2026-11-10',
      productId: 'cafe',
      page: 3,
    });
  });

  it('com uma data só, mostra aquele dia', () => {
    const params = new URLSearchParams('de=2026-11-05');
    expect(parseSalesFilters(params, NOW)).toMatchObject({
      from: '2026-11-05',
      to: '2026-11-05',
    });
  });

  it('data inválida, período invertido ou página estranha voltam ao padrão', () => {
    for (const search of [
      'de=2026-02-30',
      'de=2026-11-10&ate=2026-11-01',
      'pagina=-2',
      'pagina=abc',
    ]) {
      expect(parseSalesFilters(new URLSearchParams(search), NOW)).toMatchObject(
        { from: '2026-11-17', to: '2026-11-17', page: 1 },
      );
    }
  });
});

describe('salesFiltersToSearch', () => {
  it('deixa o padrão fora do endereço', () => {
    const filters = parseSalesFilters(new URLSearchParams(), NOW);
    expect(salesFiltersToSearch(filters, NOW).toString()).toBe('');
  });

  it('volta ao mesmo endereço que leu', () => {
    const search = 'de=2026-11-01&ate=2026-11-10&produto=cafe&pagina=2';
    const filters = parseSalesFilters(new URLSearchParams(search), NOW);
    expect(salesFiltersToSearch(filters, NOW).toString()).toBe(search);
  });
});
