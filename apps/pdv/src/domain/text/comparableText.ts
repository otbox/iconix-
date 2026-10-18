// Mesma regra do ERP: compara sem acentos e sem diferenciar maiúsculas, para
// "cafe" achar "Café" e "trico" achar "Tricô".
export function toComparableText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}
