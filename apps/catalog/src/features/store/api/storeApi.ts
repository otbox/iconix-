import { requestBackend } from '../../../services/backendApi.js';

export const STORE_PATH = '/api/v1/store';

/** Um dia de atendimento ("HH:MM"). Dia fora da lista = loja fechada. */
export type OpeningHours = {
  /** 0 = domingo … 6 = sábado. */
  weekday: number;
  opensAt: string;
  closesAt: string;
};

// Formato devolvido por GET /api/v1/store (StoreDto no backend). isOpen e o
// horário de hoje vêm calculados no relógio da loja (São Paulo). Texto null
// = a loja pediu para não mostrar aquele bloco.
export type StoreInfo = {
  openingHours: OpeningHours[];
  isOpen: boolean;
  todayOpensAt: string | null;
  todayClosesAt: string | null;
  pickupAddress: string | null;
  warrantyTitle: string | null;
  /** Texto da garantia no card da vitrine. */
  warrantyExchangePolicy: string | null;
  /** Texto curto da garantia na página do produto. */
  warrantyPeriod: string | null;
  /** Local do estoque na página do produto esgotado. */
  stockLocation: string | null;
  /** Aviso do card "Procurando mais?". */
  newArrivalsNotice: string | null;
};

export async function fetchStoreInfo(): Promise<StoreInfo> {
  const response = await requestBackend(STORE_PATH);
  return (await response.json()) as StoreInfo;
}
