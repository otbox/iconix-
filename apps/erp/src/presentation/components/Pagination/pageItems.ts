export type PageItem = number | 'ellipsis';

// Até 7 páginas, todas aparecem. Acima disso, como no Figma ("1 2 3 … 24"):
// a primeira, a última, a atual com as vizinhas e reticências no lugar das
// que faltam. Reticências que esconderiam uma página só viram essa página.
const MAX_PAGES_WITHOUT_ELLIPSIS = 7;

export function getPageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= MAX_PAGES_WITHOUT_ELLIPSIS) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  // Perto das pontas a janela encosta nelas: na página 1 fica "1 2 3 … 24" e
  // na última, "1 … 22 23 24".
  const start = Math.max(2, Math.min(page - 1, totalPages - 2));
  const end = Math.min(totalPages - 1, Math.max(page + 1, 3));

  const items: PageItem[] = [1];
  if (start === 3) items.push(2);
  else if (start > 3) items.push('ellipsis');
  for (let i = start; i <= end; i++) items.push(i);
  if (end === totalPages - 2) items.push(totalPages - 1);
  else if (end < totalPages - 2) items.push('ellipsis');
  items.push(totalPages);
  return items;
}
