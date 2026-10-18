// Conversa com a loja pelo WhatsApp: número, link e abertura da conversa.
// Usado pelo pedido do carrinho, pelo "Falar sobre este produto" e pelo
// "Avise-me quando chegar" do produto esgotado.

// WhatsApp do Sergio, dono da loja, que recebe os pedidos (definido na
// US-08). Fica no formato internacional, só com dígitos (+55 11 97327-0076),
// que é o que o wa.me e o WhatsApp Web aceitam.
export const STORE_WHATSAPP_NUMBER = '5511973270076';

// No celular, o wa.me abre direto o aplicativo do WhatsApp.
const WHATSAPP_APP_URL = `https://wa.me/${STORE_WHATSAPP_NUMBER}`;
// No computador, o wa.me mostraria antes uma página perguntando se é para
// abrir o aplicativo ou o WhatsApp Web; indo direto para o Web, o cliente
// pula esse passo e não precisa ter o aplicativo instalado.
const WHATSAPP_WEB_URL = `https://web.whatsapp.com/send?phone=${STORE_WHATSAPP_NUMBER}`;

// "Mobile" cobre os celulares que não se identificam como Android ou iPhone.
// Tablets também entram, porque têm o aplicativo do WhatsApp.
const MOBILE_USER_AGENT_PATTERN = /Android|iPhone|iPad|iPod|Mobile/i;

// userAgentData só existe nos navegadores baseados no Chromium, por isso não
// está nos tipos do DOM do TypeScript.
type NavigatorWithUserAgentData = Navigator & {
  userAgentData?: { mobile: boolean };
};

// Na dúvida, é melhor tratar como celular: o wa.me também funciona no
// computador (com um passo a mais), mas no celular o WhatsApp Web não abre a
// conversa. Por isso basta um dos dois sinais. O userAgentData.mobile
// sozinho não serve: ele é falso nos tablets Android, que têm o aplicativo.
export function isMobileDevice(): boolean {
  const { userAgentData, userAgent } = navigator as NavigatorWithUserAgentData;
  return (
    userAgentData?.mobile === true || MOBILE_USER_AGENT_PATTERN.test(userAgent)
  );
}

// A mensagem tem quebras de linha, acentos e às vezes "&" no nome do
// produto; sem codificar, o texto seria cortado no primeiro "&".
export function buildWhatsAppUrl(
  message: string,
  { mobile }: { mobile: boolean },
): string {
  const text = encodeURIComponent(message);
  return mobile
    ? `${WHATSAPP_APP_URL}?text=${text}`
    : `${WHATSAPP_WEB_URL}&text=${text}`;
}

// Abre a conversa com a loja numa aba nova, com a mensagem já escrita; falta
// só o cliente tocar em enviar. Precisa ser chamada direto no clique: fora de
// um gesto do cliente, o navegador bloqueia a aba nova.
//
// noopener: a aba do WhatsApp não ganha acesso a esta (window.opener). Com
// ele, window.open sempre devolve null, então não dá para saber se o
// navegador bloqueou a aba; por isso o link volta para a página mostrar como
// reserva ("Abrir o WhatsApp").
export function openWhatsAppChat(message: string): string {
  const whatsAppUrl = buildWhatsAppUrl(message, { mobile: isMobileDevice() });
  window.open(whatsAppUrl, '_blank', 'noopener,noreferrer');
  return whatsAppUrl;
}
