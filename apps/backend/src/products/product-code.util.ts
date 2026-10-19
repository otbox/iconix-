import Sqids from 'sqids';

// Código interno do produto (ex.: "K7P2Q"), que o cliente cita no catálogo e
// o ERP e o PDV usam na busca. Sai do codeNumber, uma sequência que começa
// em 1, embaralhado pelo Sqids para não dar para ver a ordem nem quantos
// produtos existem. Esconde a sequência, mas não é segredo: quem tem o
// alfabeto consegue voltar ao número.
//
// NÃO MUDE O ALFABETO: os códigos já gravados (e impressos em etiquetas)
// vieram dele, e com outro alfabeto um produto novo poderia ganhar o código
// de um antigo. Maiúsculas e dígitos, sem 0, O, 1, I e L, que se confundem
// ao ditar ou ler a etiqueta.
const PRODUCT_CODE_ALPHABET = 'NRX2GH7CZ8F9B3PWMA5VT6YSDJQUEK4';
const PRODUCT_CODE_MIN_LENGTH = 5;

const sqids = new Sqids({
  alphabet: PRODUCT_CODE_ALPHABET,
  minLength: PRODUCT_CODE_MIN_LENGTH,
});

export function encodeProductCode(codeNumber: number): string {
  return sqids.encode([codeNumber]);
}
