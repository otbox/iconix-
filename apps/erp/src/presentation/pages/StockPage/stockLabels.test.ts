import { describe, expect, it } from 'vitest';
import {
  formatDayAndTime,
  formatDaysAgo,
  formatEntrySource,
  formatMovementQuantity,
  formatPercent,
  formatReceivedInvoices,
  formatStockQuantity,
  getLevelCaption,
} from './stockLabels.js';

const NOW = new Date(2026, 9, 5, 15, 0);

describe('pílula e legenda de estoque', () => {
  it('mostra a quantidade com dois dígitos, como no Figma', () => {
    expect(formatStockQuantity(4, 'un')).toBe('04 un');
    expect(formatStockQuantity(45, 'un')).toBe('45 un');
    expect(formatStockQuantity(120, 'un')).toBe('120 un');
  });

  it('diz quanto falta ou sobra até o mínimo no CRÍTICO e no ATENÇÃO', () => {
    expect(getLevelCaption('critical', -16, 'un')).toBe('-16 un p/ mín');
    expect(getLevelCaption('warning', 2, 'un')).toBe('+2 un p/ mín');
  });

  it('cobre o produto zerado com mínimo zero e o que está no mínimo', () => {
    expect(getLevelCaption('critical', 0, 'un')).toBe('Sem estoque');
    expect(getLevelCaption('warning', 0, 'un')).toBe('No mínimo');
  });

  it('dá o nome da faixa no NORMAL', () => {
    expect(getLevelCaption('aboveMinimum', 8, 'un')).toBe('Acima do mín');
    expect(getLevelCaption('regular', 14, 'un')).toBe('Regular');
    expect(getLevelCaption('healthy', 20, 'un')).toBe('Saudável');
  });
});

describe('datas', () => {
  it('escreve hoje e ontem com a hora, e os outros dias com a data', () => {
    expect(formatDayAndTime('2026-10-05T07:45:00', NOW)).toBe('Hoje, 07:45');
    expect(formatDayAndTime('2026-10-04T16:20:00', NOW)).toBe('Ontem, 16:20');
    expect(formatDayAndTime('2024-05-28T10:15:00', NOW)).toBe('28/05/2024');
    expect(formatDayAndTime('não é data', NOW)).toBe('—');
  });

  it('conta os dias desde o último balanço', () => {
    expect(formatDaysAgo('2026-10-02T18:00:00', NOW)).toBe('há 3 dias');
    expect(formatDaysAgo('2026-10-04T18:00:00', NOW)).toBe('ontem');
    expect(formatDaysAgo('2026-10-05T08:00:00', NOW)).toBe('hoje');
  });
});

describe('textos dos cards e da última entrada', () => {
  it('junta o fornecedor e a NF', () => {
    expect(
      formatEntrySource({
        date: '2024-05-28T10:15:00',
        supplierName: 'Distrib. Elétrica',
        invoiceNumber: '4110',
      }),
    ).toBe('Distrib. Elétrica (NF #4110)');
    expect(
      formatEntrySource({
        date: '2024-05-28T10:15:00',
        supplierName: 'Atelier',
        invoiceNumber: null,
      }),
    ).toBe('Atelier');
    // O fornecedor é opcional (#258): sem ele, só a NF.
    expect(
      formatEntrySource({
        date: '2026-10-05T10:15:00',
        supplierName: null,
        invoiceNumber: '777',
      }),
    ).toBe('NF #777');
  });

  it('lista as NFs recebidas hoje como no Figma', () => {
    expect(formatReceivedInvoices(['4412', '4409'], 84)).toBe(
      'Recebido: NF-e #4412 • #4409',
    );
  });

  it('diz o que entrou hoje quando não há NF', () => {
    expect(formatReceivedInvoices([], 12)).toBe('Sem NF-e informada');
    expect(formatReceivedInvoices([], 0)).toBe('Nenhuma entrada hoje');
  });

  it('escreve a acurácia com vírgula', () => {
    expect(formatPercent(98.4)).toBe('98,4%');
    expect(formatPercent(100)).toBe('100,0%');
  });
});

describe('quantidade da movimentação', () => {
  it('soma na entrada, tira no ajuste e mostra a contagem no inventário', () => {
    expect(formatMovementQuantity('purchase', 56, 'un')).toBe('+56 un');
    expect(formatMovementQuantity('return', 1, 'un')).toBe('+1 un');
    expect(formatMovementQuantity('adjustment', 2, 'un')).toBe('-2 un');
    expect(formatMovementQuantity('sale', 3, 'un')).toBe('-3 un');
    expect(formatMovementQuantity('initial', 12, 'un')).toBe('+12 un');
    expect(formatMovementQuantity('inventory', 30, 'un')).toBe(
      'Contagem: 30 un',
    );
  });
});
