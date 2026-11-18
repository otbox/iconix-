// PROVISÓRIO: dados da Loja ES que o Figma mostra (faixa da vitrine, página
// do produto, folha de atendimento), mas que o backend ainda não tem. Ficam
// num lugar só para o PO conferir e trocar. A área de entrega e os locais de
// retirada do Figma citavam "Grande Vitória" e "Vitória & Vila Velha", mas a
// loja do cliente fica em Cajamar-SP (#268); removidos até o PO confirmar o
// texto real. Trocar pelos dados de um endpoint da loja (ex.: GET
// /api/v1/store) quando existir; cada uso fica marcado com "// Dado provisório".
export const STORE_INFO = {
  /** A faixa da vitrine mostra sempre "Loja Aberta": não há horário real para saber quando fecha. */
  isOpen: true,
  /** Horário em que a loja fecha hoje ("Hoje até 18h"). */
  todayClosingTime: '18h',
  /** Horário de atendimento pelo WhatsApp. */
  serviceHours: 'Segunda a Sábado das 09h às 18h',
  /** Locais de retirada ("Retirada Local / Combine com a loja"), sem citar cidade até o PO confirmar o endereço real (#268). */
  pickupLocations: 'Combine com a loja',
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
