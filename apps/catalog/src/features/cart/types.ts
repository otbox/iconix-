// O carrinho guarda só o id e a quantidade de cada produto. Nome, foto e
// preço vêm sempre da lista atual do catálogo, para nunca mostrar um preço
// antigo que ficou salvo no navegador.
export type CartItem = {
  productId: string;
  quantity: number;
};
