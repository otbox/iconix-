import type { PdvProduct } from './product.types.js';

// A linha guarda o produto do momento em que entrou na sacola: se o preço
// mudar durante a venda, o cliente paga o que viu no caixa.
export type CartLine = {
  product: PdvProduct;
  quantity: number;
};

export type CartSummary = {
  /** Linhas da sacola (produtos diferentes). É o "N itens" do Figma. */
  lineCount: number;
  /** Soma das quantidades. É o "(M unidades)" do Figma. */
  unitCount: number;
  subtotalInCents: number;
};

// As funções abaixo não alteram a lista recebida: devolvem uma nova, como o
// React espera de um estado.

/** Passar o mesmo produto de novo soma a quantidade, sem criar outra linha. */
export function addProductToCart(
  lines: CartLine[],
  product: PdvProduct,
): CartLine[] {
  if (lines.some((line) => line.product.id === product.id)) {
    return lines.map((line) =>
      line.product.id === product.id
        ? { ...line, quantity: line.quantity + 1 }
        : line,
    );
  }

  return [...lines, { product, quantity: 1 }];
}

/** Unidades do produto que já estão na sacola (0 quando não está). */
export function quantityInCart(lines: CartLine[], productId: string): number {
  return lines.find((line) => line.product.id === productId)?.quantity ?? 0;
}

export function removeCartLine(
  lines: CartLine[],
  productId: string,
): CartLine[] {
  return lines.filter((line) => line.product.id !== productId);
}

/** Quantidade zero (o "−" na última unidade) tira a linha da sacola. */
export function changeCartLineQuantity(
  lines: CartLine[],
  productId: string,
  quantity: number,
): CartLine[] {
  if (!Number.isSafeInteger(quantity)) {
    throw new RangeError(`Quantidade inválida: ${quantity}`);
  }
  if (quantity <= 0) return removeCartLine(lines, productId);

  return lines.map((line) =>
    line.product.id === productId ? { ...line, quantity } : line,
  );
}

export function lineTotalInCents(line: CartLine): number {
  return line.product.priceInCents * line.quantity;
}

export function summarizeCart(lines: CartLine[]): CartSummary {
  return {
    lineCount: lines.length,
    unitCount: lines.reduce((total, line) => total + line.quantity, 0),
    subtotalInCents: lines.reduce(
      (total, line) => total + lineTotalInCents(line),
      0,
    ),
  };
}

function plural(count: number, singular: string, pluralForm: string) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** "5 itens na sacola (7 unidades)", como no Figma. */
export function describeBagCount({ lineCount, unitCount }: CartSummary) {
  return `${plural(lineCount, 'item', 'itens')} na sacola (${plural(
    unitCount,
    'unidade',
    'unidades',
  )})`;
}

/** "Subtotal (5 itens)": o Figma conta as linhas, não as unidades. */
export function describeLineCount(lineCount: number) {
  return plural(lineCount, 'item', 'itens');
}
