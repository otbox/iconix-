import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';

/** Aviso para quando a requisição nem chega ao servidor. */
export const NETWORK_ERROR_MESSAGE =
  'Não foi possível falar com o servidor. Confira a internet e tente novamente.';

// O fetch rejeita com TypeError quando a requisição nem chega ao servidor
// (celular sem internet, backend fora do ar).
export function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError;
}

// Nome de cada campo como aparece na tela. No 400 o backend cita o campo pelo
// nome da API, em mensagens ora em inglês ("sellingPrice must be a positive
// number"), ora em português ("category inválida."): o texto dele não vai
// para a tela, só serve para saber qual campo foi recusado.
const FIELD_LABELS = {
  name: 'Nome',
  category: 'Categoria',
  sellingPrice: 'Preço de venda',
  costPrice: 'Preço de custo',
  description: 'Descrição',
  image: 'Foto do produto',
} as const;

type ProductField = keyof typeof FIELD_LABELS;

function joinLabels(labels: string[]): string {
  return labels.length === 1
    ? labels[0]
    : `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
}

function describeInvalidFields(detail: string): string {
  const fields = (Object.keys(FIELD_LABELS) as ProductField[]).filter((field) =>
    new RegExp(`\\b${field}\\b`).test(detail),
  );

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
 * `fallback` cobre o que não tem tratamento próprio (ex.: erro 500).
 */
export function describeProductSaveError(
  error: unknown,
  fallback: string,
): string {
  if (hasBackendStatus(error, HTTP_STATUS.PAYLOAD_TOO_LARGE)) {
    return 'A foto é grande demais para o servidor, que aceita até 5 MB. Tire outra foto ou escolha uma imagem menor.';
  }
  if (hasBackendStatus(error, HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE)) {
    return 'O servidor não aceitou o formato da foto. Escolha uma imagem JPG, PNG ou WEBP.';
  }
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return describeInvalidFields(error.message);
  }
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;

  return fallback;
}
