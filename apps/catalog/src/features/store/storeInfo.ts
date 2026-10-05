// PROVISÓRIO: dados da Loja ES que o Figma mostra (faixa da vitrine, página
// do produto, folha de atendimento), mas que o backend ainda não tem. Ficam
// num lugar só para o PO conferir e trocar. Os textos seguem o Figma ("Grande
// Vitória", "Vitória & Vila Velha"), embora a loja do cliente fique em
// Cajamar-SP. Trocar pelos dados de um endpoint da loja (ex.: GET
// /api/v1/store) quando existir; cada uso fica marcado com "// Dado provisório".
export const STORE_INFO = {
  /** A faixa da vitrine mostra sempre "Loja Aberta": não há horário real para saber quando fecha. */
  isOpen: true,
  /** Horário em que a loja fecha hoje ("Hoje até 19h"). */
  todayClosingTime: '19h',
  /** Horário de atendimento pelo WhatsApp. */
  serviceHours: 'Segunda a Sábado das 08h às 19h',
  /** Área de entrega ("Entrega expressa na Grande Vitória"). */
  deliveryArea: 'Grande Vitória',
  /** Locais de retirada ("Retirada Local / Vitória & Vila Velha"). */
  pickupLocations: 'Vitória & Vila Velha',
  /** Prazo para retirar na loja ("Retirada em até 2h"). */
  pickupTime: '2h',
  warranty: {
    title: 'Garantia Loja ES',
    /** Card da vitrine. */
    exchangePolicy: 'Troca fácil em até 7 dias na loja ou pelo WhatsApp.',
    /** Página do produto ("3 meses oficial"). */
    period: '3 meses',
  },
  /** Parcelas sem juros ("em até 2× de R$ 32,50"). */
  installments: 2,
  /** Formas de pagamento, no produto em promoção ("Pagamento via Pix ou Cartão na entrega"). */
  paymentMethods: 'Pix ou Cartão na entrega',
  /** Local do estoque, na página do produto esgotado ("Loja ES • Estoque Central"). */
  stockLocation: 'Estoque Central',
  /** Card "Procurando mais?" da vitrine filtrada. */
  newArrivalsNotice: 'Chegam novidades todas as sextas na loja!',
} as const;
