export type CsvValue = string | number | null | undefined;
export type CsvRow = readonly CsvValue[];

// O Excel em português separa as colunas por ponto e vírgula (a vírgula é a
// casa decimal) e só reconhece os acentos com o BOM do UTF-8 no começo.
const SEPARATOR = ';';
const LINE_BREAK = '\r\n';
const UTF8_BOM = '\uFEFF';

// Texto que começa com = + - @ vira fórmula no Excel; o apóstrofo o mantém
// como texto. Até "-2+3" é fórmula, então o "-" só passa sem apóstrofo
// quando o texto inteiro é um número negativo ("-16" ou "-1,5").
const FORMULA_START = /^[=+\-@\t\r]/;
const NEGATIVE_NUMBER = /^-\d+(?:[.,]\d+)?$/;
const NEEDS_QUOTES = /[";\r\n]/;

function formatValue(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    // Número com vírgula decimal e sem separador de milhar: 1234,5.
    return Number.isFinite(value)
      ? value.toLocaleString('pt-BR', {
          useGrouping: false,
          maximumFractionDigits: 20,
        })
      : '';
  }
  const isFormula = FORMULA_START.test(value) && !NEGATIVE_NUMBER.test(value);
  const text = isFormula ? `'${value}` : value;
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows: readonly CsvRow[]): string {
  return rows
    .map((row) => row.map(formatValue).join(SEPARATOR))
    .join(LINE_BREAK);
}

// Baixa a planilha no navegador (ex.: "Exportar planilha" de Produtos). A
// primeira linha é o cabeçalho; valores em dinheiro já devem vir formatados.
export function downloadCsv(fileName: string, rows: readonly CsvRow[]): void {
  const blob = new Blob([UTF8_BOM + toCsv(rows)], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  // Alguns navegadores ainda leem o endereço logo depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
