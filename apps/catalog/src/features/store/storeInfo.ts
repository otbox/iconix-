// PROVISÓRIO: dados da Loja ES que o Figma mostra (faixa da vitrine, página
// do produto, folha de atendimento), mas que o backend ainda não tem. Ficam
// num lugar só para o PO conferir e trocar. Os textos seguem o Figma ("Grande
// Vitória", "Vitória & Vila Velha"), embora a loja do cliente fique em
// Cajamar-SP. Trocar pelos dados de um endpoint da loja (ex.: GET
// /api/v1/store) quando existir; cada uso fica marcado com "// Dado provisório".
// Endereço da loja, usado quando VITE_STORE_PICKUP_ADDRESS não está no .env.
export const DEFAULT_PICKUP_ADDRESS =
  'R. Dorva Banharo Salgueiro, 120 - Centro, Cajamar - SP, 07750-765';

// Lido na hora do build (o Vite troca import.meta.env pelo valor do .env).
// Vazio ou só espaços, vale o texto padrão: o card nunca fica sem endereço.
export function resolvePickupAddress(configuredAddress: string | undefined) {
  return configuredAddress?.trim() || DEFAULT_PICKUP_ADDRESS;
}

// Busca o endereço no Google Maps: no celular abre o aplicativo, no computador
// a página do mapa.
export function getMapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export const STORE_INFO = {
  /** A faixa da vitrine mostra sempre "Loja Aberta": não há horário real para saber quando fecha. */
  isOpen: true,
  /** Horário em que a loja fecha hoje ("Hoje até 18h"). */
  todayClosingTime: '18h',
  /** Horário de atendimento pelo WhatsApp. */
  serviceHours: 'Segunda a Sábado das 09h às 18h',
  /** Área de entrega ("Pronta Entrega na Grande Vitória", na página do produto). */
  deliveryArea: 'Grande Vitória',
  /** Endereço de retirada ("Retirada Local"): configurável pelo .env (VITE_STORE_PICKUP_ADDRESS). */
  pickupAddress: resolvePickupAddress(
    import.meta.env.VITE_STORE_PICKUP_ADDRESS,
  ),
  /** Prazo para retirar na loja ("Retirada em até 2h"). */
  pickupTime: '2h',
  warranty: {
    title: 'Garantia Loja ES',
    /** Card da vitrine. */
    exchangePolicy: 'Garantia de até 30 dias apenas para defeitos de fábrica.',
    /** Página do produto ("Até 30 dias, só defeitos de fábrica"). */
    period: 'Até 30 dias, só defeitos de fábrica',
  },
  /** Local do estoque, na página do produto esgotado ("Loja ES • Estoque Central"). */
  stockLocation: 'Estoque Central',
  /** Card "Procurando mais?" da vitrine filtrada. */
  newArrivalsNotice: 'Chegam novidades todas as sextas na loja!',
} as const;
