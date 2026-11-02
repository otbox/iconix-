import { openWhatsAppChat } from '../../../whatsapp/whatsAppLink.js';

// Não tenta cobrir todo e-mail possível: só barra os erros de digitação
// comuns (sem @, sem domínio, com espaço). Quem confirma é o atendente.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// O número como o cliente costuma digitar: "+55 (11) 97327-0076",
// "11 97327.0076" ou só os dígitos.
const PHONE_PATTERN = /^\+?[\d\s().-]+$/;
// DDD + número (10 dígitos no fixo, 11 no celular), com ou sem o 55 do
// Brasil na frente (até 13).
const MIN_PHONE_DIGITS = 10;
const MAX_PHONE_DIGITS = 13;

const EMPTY_CONTACT_ERROR = 'Digite seu WhatsApp ou e-mail.';
const INVALID_CONTACT_ERROR = 'Digite um WhatsApp com DDD ou um e-mail válido.';

const RESTOCK_ALERT_NOTICE =
  'Abrimos o WhatsApp com o seu pedido de aviso. É só tocar em enviar.';

// Devolve a mensagem de erro do campo, ou null quando o contato é válido.
export function validateRestockContact(contact: string): string | null {
  const trimmedContact = contact.trim();
  if (!trimmedContact) return EMPTY_CONTACT_ERROR;

  if (trimmedContact.includes('@')) {
    return EMAIL_PATTERN.test(trimmedContact) ? null : INVALID_CONTACT_ERROR;
  }

  const digitCount = trimmedContact.replace(/\D/g, '').length;
  const isPhone =
    PHONE_PATTERN.test(trimmedContact) &&
    digitCount >= MIN_PHONE_DIGITS &&
    digitCount <= MAX_PHONE_DIGITS;
  return isPhone ? null : INVALID_CONTACT_ERROR;
}

type RestockAlertRequest = {
  productName: string;
  /** Código de referência sem o "#" (ex.: "LJ-4491"). */
  referenceCode: string;
  contact: string;
};

export function buildRestockAlertMessage({
  productName,
  referenceCode,
  contact,
}: RestockAlertRequest): string {
  return `Quero ser avisado quando o ${productName} (Cód: #${referenceCode}) voltar ao estoque. Meu contato: ${contact.trim()}`;
}

export type RestockAlertResult = {
  /** Aviso para mostrar ao cliente depois de tocar em "Enviar no WhatsApp". */
  notice: string;
  /** Link do WhatsApp com o pedido, para o caso de a aba nova não abrir. */
  whatsAppUrl: string;
};

// PROVISÓRIO: o backend ainda não tem onde guardar o pedido de aviso, então
// ele vai para o WhatsApp da loja, já escrito, e o atendente avisa o
// cliente. Trocar pela chamada ao endpoint (ex.: POST
// /api/v1/catalog/products/:id/restock-alerts) quando ele existir.
// Como no placeOrder do carrinho, precisa ser chamada direto no clique: fora
// de um gesto do cliente, o navegador bloqueia a aba nova.
export function requestRestockAlert(
  request: RestockAlertRequest,
): RestockAlertResult {
  const whatsAppUrl = openWhatsAppChat(buildRestockAlertMessage(request));
  return { notice: RESTOCK_ALERT_NOTICE, whatsAppUrl };
}
