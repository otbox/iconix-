import { describe, expect, it } from 'vitest';
import type { StockMovementRecordType } from '../../../domain/stock/stock.types.js';
import {
  formatCurrency,
  formatDateKey,
  formatDayAndTime,
  formatDaysAgo,
  formatEntrySource,
  formatRecordedQuantity,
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

describe('quantidade da movimentação gravada (#180)', () => {
  const recorded = (
    type: StockMovementRecordType,
    previousStock: number,
    resultingStock: number,
  ) => ({ type, previousStock, resultingStock, quantity: 0 });

  it('mostra a entrada com "+" e a saída com "-", pelo saldo antes e depois', () => {
    expect(formatRecordedQuantity(recorded('purchase', 4, 60), 'un')).toBe(
      '+56 un',
    );
    expect(formatRecordedQuantity(recorded('breakage', 5, 3), 'un')).toBe(
      '-2 un',
    );
    // O ajuste que somou aparece como entrada.
    expect(formatRecordedQuantity(recorded('adjustment', 5, 8), 'un')).toBe(
      '+3 un',
    );
  });

  it('no inventário, mostra a contagem e a diferença', () => {
    expect(formatRecordedQuantity(recorded('inventory', 37, 34), 'un')).toBe(
      '= 34 un (ajuste de -3 un)',
    );
    expect(formatRecordedQuantity(recorded('inventory', 4, 4), 'un')).toBe(
      '= 4 un (sem diferença)',
    );
  });

  it('escreve centavos em reais e o dia sem fuso', () => {
    expect(formatCurrency(1640)).toBe('R$ 16,40');
    expect(formatCurrency(1482050)).toBe('R$ 14.820,50');
    expect(formatDateKey('2026-10-24')).toBe('24/10/2026');
  });
});
