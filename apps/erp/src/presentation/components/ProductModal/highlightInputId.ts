/** Id do campo de cada linha; o da primeira recebe o foco no erro. */
export function highlightInputId(index: number): string {
  return `product-highlight-${index}`;
}
