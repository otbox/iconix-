// Forma de comparar o que a pessoa digita sem diferenciar maiúsculas nem
// acentos: "eletronicos" e "Eletrônicos" ficam iguais. O NFD separa o
// acento da letra, e o replace tira as marcas de acento (U+0300 a U+036F).
export function toComparableText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
