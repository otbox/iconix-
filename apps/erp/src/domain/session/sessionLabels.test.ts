import { describe, expect, it } from 'vitest';
import {
  describeCashSessionStatus,
  describePendingSales,
} from './sessionLabels.js';

describe('textos da moldura', () => {
  it('descreve o estado do caixa', () => {
    expect(describeCashSessionStatus('open')).toBe('Caixa Aberto');
    expect(describeCashSessionStatus('closed')).toBe('Caixa Fechado');
  });

  it('conta as vendas pendentes no singular e no plural', () => {
    expect(describePendingSales(0)).toBe('Sincronizado');
    expect(describePendingSales(1)).toBe('1 pendente');
    expect(describePendingSales(3)).toBe('3 pendentes');
  });
});
