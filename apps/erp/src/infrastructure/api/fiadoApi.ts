import type { Fiado, NewFiado } from '../../domain/fiado/fiado.types.js';
import { requestBackend } from './backendApi.js';

// Fiados do balcão (#302). Todas as rotas exigem login.
const FIADOS_PATH = '/api/v1/fiados';

/** Filtros do backend; sem filtro, vêm todos (pendentes e pagos). */
export type FiadoFilter = 'pending' | 'dueToday' | 'overdue' | 'paid';

/** Pela data prevista: quem vence primeiro vem primeiro. */
export async function fetchFiados(filter?: FiadoFilter): Promise<Fiado[]> {
  const query = filter ? `?filter=${filter}` : '';
  const res = await requestBackend(`${FIADOS_PATH}${query}`);
  return (await res.json()) as Fiado[];
}

export async function createFiado(fiado: NewFiado): Promise<Fiado> {
  const res = await requestBackend(FIADOS_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fiado),
  });
  return (await res.json()) as Fiado;
}

export async function markFiadoAsPaid(id: string): Promise<Fiado> {
  const res = await requestBackend(
    `${FIADOS_PATH}/${encodeURIComponent(id)}/pago`,
    { method: 'PATCH' },
  );
  return (await res.json()) as Fiado;
}
