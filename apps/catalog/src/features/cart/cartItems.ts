import type { CartItem } from './types.js';

// Para tirar um produto do carrinho usa-se "Remover", e não quantidade 0.
export const MIN_CART_ITEM_QUANTITY = 1;

export function isValidCartItemQuantity(quantity: unknown): quantity is number {
  return (
    Number.isSafeInteger(quantity) &&
    (quantity as number) >= MIN_CART_ITEM_QUANTITY
  );
}

export function assertValidCartItemQuantity(quantity: number) {
  if (!isValidCartItemQuantity(quantity)) {
    throw new RangeError(
      `Quantidade inválida para o carrinho: ${quantity} (mínimo ${MIN_CART_ITEM_QUANTITY})`,
    );
  }
}

// As funções abaixo não alteram a lista recebida: devolvem uma nova (ou a
// mesma, quando nada muda), como o React espera de um estado.

export function addCartItem(items: CartItem[], productId: string): CartItem[] {
  // Adicionar de novo não duplica nem soma: no card, o mesmo botão alterna
  // entre adicionar e remover. A quantidade só muda por changeCartItemQuantity,
  // que ainda não tem tela.
  if (items.some((item) => item.productId === productId)) {
    return items;
  }

  return [...items, { productId, quantity: MIN_CART_ITEM_QUANTITY }];
}

export function removeCartItem(
  items: CartItem[],
  productId: string,
): CartItem[] {
  return items.filter((item) => item.productId !== productId);
}

export function changeCartItemQuantity(
  items: CartItem[],
  productId: string,
  quantity: number,
): CartItem[] {
  assertValidCartItemQuantity(quantity);

  return items.map((item) =>
    item.productId === productId ? { ...item, quantity } : item,
  );
}
