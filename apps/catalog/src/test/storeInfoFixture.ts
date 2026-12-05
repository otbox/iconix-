import type { StoreInfo } from '../features/store/api/storeApi.js';

// Resposta de GET /api/v1/store nos testes: os valores iniciais da tabela da
// loja no backend, com a loja aberta (em expediente).
export const TEST_STORE_INFO: StoreInfo = {
  openingHours: [1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    opensAt: '09:00',
    closesAt: '18:00',
  })),
  isOpen: true,
  todayOpensAt: '09:00',
  todayClosesAt: '18:00',
  pickupAddress:
    'R. Dorva Banharo Salgueiro, 120 - Centro, Cajamar - SP, 07750-765',
  warrantyTitle: 'Garantia Loja ES',
  warrantyExchangePolicy:
    'Garantia de até 30 dias apenas para defeitos de fábrica.',
  warrantyPeriod: 'Até 30 dias, só defeitos de fábrica',
  stockLocation: 'Estoque Central',
  newArrivalsNotice: 'Chegam novidades todas as sextas na loja!',
};
