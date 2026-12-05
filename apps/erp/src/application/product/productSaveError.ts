import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';

/** O 409 do produto: o código de barras já é de outro produto. */
export const BARCODE_TAKEN_MESSAGE =
  'Já existe outro produto com este código de barras. Confira os números ou edite o outro produto.';

/**
 * Campos que o formulário avisa no próprio campo quando o 400 do backend cita
 * só eles: os de texto livre (o limite de caracteres mudou no servidor, por
 * exemplo) e a chave do destaque.
 */
export const FIELD_REJECTABLE = [
  'brand',
  'variant',
  'collection',
  'highlights',
  'isFeatured',
] as const;
export type RejectableField = (typeof FIELD_REJECTABLE)[number];

/** O 400 citou só campos que o formulário avisa no próprio campo. */
export interface RejectedFieldsResult {
  rejectedFields: RejectableField[];
}

/** Como terminou a tentativa de salvar o produto. */
export type ProductSaveResult =
  'saved' | 'failed' | 'barcode-taken' | RejectedFieldsResult;

// O único 409 do produto: o código de barras já é de outro produto.
export function isBarcodeTaken(error: unknown): boolean {
  return hasBackendStatus(error, HTTP_STATUS.CONFLICT);
}

/** Aviso para quando a requisição nem chega ao servidor. */
export const NETWORK_ERROR_MESSAGE =
  'Não foi possível falar com o servidor. Confira a internet e tente novamente.';

// O fetch rejeita com TypeError quando a requisição nem chega ao servidor
// (celular sem internet, backend fora do ar).
export function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError;
}

// Nome de cada campo como aparece na tela. No 400 o backend cita o campo pelo
// nome da API, em mensagens ora em inglês ("basePrice must be a positive
// number"), ora em português ("category inválida."): o texto dele não vai
// para a tela, só serve para saber qual campo foi recusado.
const FIELD_LABELS = {
  name: 'Nome',
  category: 'Categoria',
  basePrice: 'Preço no cartão',
  pixDiscountPercent: 'Desconto do Pix',
  costPrice: 'Preço de custo',
  description: 'Descrição',
  barcode: 'Código de barras (EAN)',
  image: 'Foto do produto',
  isActiveInCatalog: 'Aparece no catálogo',
  brand: 'Marca',
  variant: 'Detalhe',
  collection: 'Coleção',
  highlights: 'Características',
  isFeatured: 'Destaque na vitrine',
} as const;

type ProductField = keyof typeof FIELD_LABELS;

function findCitedFields(detail: string): ProductField[] {
  return (Object.keys(FIELD_LABELS) as ProductField[]).filter((field) =>
    new RegExp(`\\b${field}\\b`).test(detail),
  );
}

/**
 * Os campos do 400 quando todos eles podem ser avisados no próprio campo;
 * null quando não é um 400 ou quando ele cita outro campo (aí vale a
 * mensagem geral).
 */
export function findRejectedFields(error: unknown): RejectableField[] | null {
  if (!hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) return null;
  const fields = findCitedFields(error.message);
  const isRejectable = (field: string): field is RejectableField =>
    (FIELD_REJECTABLE as readonly string[]).includes(field);
  if (fields.length === 0 || !fields.every(isRejectable)) return null;
  return fields.filter(isRejectable);
}

function joinLabels(labels: string[]): string {
  return labels.length === 1
    ? labels[0]
    : `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
}

function describeInvalidFields(detail: string, category?: string): string {
  const fields = findCitedFields(detail);

  // O backend recusa a categoria que ele não tem. Até a #92 é o caso de toda
  // categoria criada pelo ERP, que fica só no navegador. A mensagem diz qual
  // categoria e o que fazer, e o formulário continua preenchido.
  if (category && fields.length === 1 && fields[0] === 'category') {
    return `A categoria "${category}" ainda não está disponível no servidor. Escolha outra categoria da lista para salvar o produto.`;
  }

  if (fields.length === 0) {
    return 'O servidor recusou os dados do produto. Confira os campos e tente novamente.';
  }

  const labels = joinLabels(fields.map((field) => FIELD_LABELS[field]));
  return fields.length === 1
    ? `O servidor não aceitou o campo ${labels}. Confira o valor e tente novamente.`
    : `O servidor não aceitou os campos ${labels}. Confira os valores e tente novamente.`;
}

/**
 * Traduz a falha ao salvar um produto numa mensagem que diz o que fazer.
 * `fallback` cobre o que não tem tratamento próprio (ex.: erro 500), e
 * `category` é a categoria enviada, citada quando é ela a recusada.
 */
export function describeProductSaveError(
  error: unknown,
  fallback: string,
  category?: string,
): string {
  if (hasBackendStatus(error, HTTP_STATUS.PAYLOAD_TOO_LARGE)) {
    return 'A foto é grande demais para o servidor, que aceita até 5 MB. Tire outra foto ou escolha uma imagem menor.';
  }
  if (hasBackendStatus(error, HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE)) {
    return 'O servidor não aceitou o formato da foto. Escolha uma imagem JPG, PNG ou WEBP.';
  }
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return describeInvalidFields(error.message, category);
  }
  if (isBarcodeTaken(error)) return BARCODE_TAKEN_MESSAGE;
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;

  return fallback;
}
