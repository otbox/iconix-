import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadCsv, toCsv } from './downloadCsv.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('toCsv', () => {
  it('separa as colunas por ponto e vírgula e as linhas por CRLF', () => {
    expect(
      toCsv([
        ['Produto', 'Código', 'Estoque'],
        ['Pilha AA Alcalina 4un', '#EL-012', 4],
      ]),
    ).toBe('Produto;Código;Estoque\r\nPilha AA Alcalina 4un;#EL-012;4');
  });

  it('escreve números com vírgula decimal e sem separador de milhar', () => {
    expect(toCsv([[1234.5, 0.2, -16]])).toBe('1234,5;0,2;-16');
  });

  it('põe entre aspas o texto com ponto e vírgula, aspas ou quebra de linha', () => {
    expect(toCsv([['Café; 500g', 'Caixa "BT"', 'linha\n2']])).toBe(
      '"Café; 500g";"Caixa ""BT""";"linha\n2"',
    );
  });

  it('não deixa texto virar fórmula no Excel', () => {
    expect(toCsv([['=SOMA(A1)', '+55', '@x', '-ab', '-16 un']])).toBe(
      "'=SOMA(A1);'+55;'@x;'-ab;'-16 un",
    );
  });

  it('protege o texto que começa com "-" e um número, como "-2+3"', () => {
    expect(toCsv([['-2+3', "-2+3+cmd|' /C calc'!A0", '-1+1']])).toBe(
      "'-2+3;'-2+3+cmd|' /C calc'!A0;'-1+1",
    );
  });

  it('deixa sem apóstrofo o texto que é só um número negativo', () => {
    expect(toCsv([['-16', '-1,5', '-0.25']])).toBe('-16;-1,5;-0.25');
  });

  it('deixa vazios os valores ausentes', () => {
    expect(toCsv([['a', null, undefined, 'b']])).toBe('a;;;b');
  });
});

describe('downloadCsv', () => {
  it('baixa a planilha com o BOM do UTF-8, que o Excel em português precisa', async () => {
    vi.useFakeTimers();
    let saved: Blob | undefined;
    const createObjectURL = vi.fn((blob: Blob) => {
      saved = blob;
      return 'blob:planilha';
    });
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe('produtos.csv');
        expect(this.getAttribute('href')).toBe('blob:planilha');
      });

    downloadCsv('produtos', [['Produto'], ['Café']]);

    expect(click).toHaveBeenCalledTimes(1);
    expect(saved?.type).toBe('text/csv;charset=utf-8');
    const bytes = new Uint8Array(await saved!.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toBe('Produto\r\nCafé');
    // O link temporário sai da página e o endereço é liberado depois.
    expect(document.querySelector('a[download]')).toBeNull();
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:planilha');
  });
});
