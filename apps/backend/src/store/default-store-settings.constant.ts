import type { StoreSettings } from './entities/store-settings.entity.js';

type DefaultStoreSettings = Omit<StoreSettings, 'id' | 'updatedAt'>;

// Valores iniciais = os textos que o catálogo mostrava fixos (storeInfo.ts)
// antes desta tabela. Só valem quando a tabela está vazia; depois, quem
// manda é o PATCH /api/v1/store. Sem "Grande Vitória" nem área de entrega
// (#268): a loja fica em Cajamar-SP.
export const DEFAULT_STORE_SETTINGS: DefaultStoreSettings = {
  // "Segunda a Sábado das 09h às 18h", horário confirmado com o Sergio
  // (ata de 22/10). Domingo fechado.
  openingHours: [1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    opensAt: '09:00',
    closesAt: '18:00',
  })),
  pickupAddress:
    'R. Dorva Banharo Salgueiro, 120 - Centro, Cajamar - SP, 07750-765',
  warrantyTitle: 'Garantia Loja ES',
  warrantyExchangePolicy:
    'Garantia de até 30 dias apenas para defeitos de fábrica.',
  warrantyPeriod: 'Até 30 dias, só defeitos de fábrica',
  stockLocation: 'Estoque Central',
  newArrivalsNotice: 'Chegam novidades todas as sextas na loja!',
};
