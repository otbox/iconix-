export type ProductInquiry = {
  /** Nome do produto, como no catálogo. */
  name: string;
  /** Código de referência sem o "#" (ex.: "RL-065"). */
  referenceCode: string;
};

// Produto e referência como aparecem na mensagem: "Relógio Simples (Ref:
// #RL-065)". O card da Caixinha de Som BT mostra só esse trecho.
export function formatProductReference({
  name,
  referenceCode,
}: ProductInquiry): string {
  return `${name} (Ref: #${referenceCode})`;
}

// Mensagem do "Falar sobre este produto", a da folha "Iniciar Atendimento" do
// Figma. A referência deixa o vendedor achar o produto certo sem perguntar.
export function buildProductInquiryMessage(product: ProductInquiry): string {
  return `Olá, Loja ES! Gostaria de tirar dúvidas sobre o produto: ${formatProductReference(product)}.`;
}
