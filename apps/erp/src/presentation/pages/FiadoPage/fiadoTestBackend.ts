// Backend falso dos testes de Fiado (só para os testes): responde como o
// FiadosController, com "hoje" fixo em TODAY.
import { vi } from 'vitest';
import type { Fiado, NewFiado } from '../../../domain/fiado/fiado.types.js';

export const TODAY = '2026-11-18';

export function makeFiado(overrides: Partial<Fiado> = {}): Fiado {
  const dueDate = overrides.dueDate ?? '2026-11-25';
  return {
    id: overrides.id ?? `fiado-${dueDate}`,
    customerName: 'Dona Maria',
    amount: 4590,
    dueDate,
    note: null,
    status: 'pending',
    paidAt: null,
    createdAt: '2026-11-10T12:00:00.000Z',
    dueToday: dueDate === TODAY,
    overdue: dueDate < TODAY,
    ...overrides,
  };
}

interface FiadoBackendOptions {
  /** Toda chamada aos fiados responde este código (backend com problema). */
  failWith?: number;
}

export function createFiadoBackend(
  initial: Fiado[] = [],
  options: FiadoBackendOptions = {},
) {
  const fiados = [...initial];
  const posted: NewFiado[] = [];
  let nextId = 1;

  const fetchSpy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const url = new URL(String(input), 'http://localhost');
      const method = init?.method ?? 'GET';
      if (!url.pathname.includes('/api/v1/fiados')) {
        return Response.json({ message: 'Not Found' }, { status: 404 });
      }
      if (options.failWith) {
        return Response.json({ message: 'erro' }, { status: options.failWith });
      }

      const payMatch = /\/api\/v1\/fiados\/([^/]+)\/pago$/.exec(url.pathname);
      if (method === 'PATCH' && payMatch) {
        const fiado = fiados.find((item) => item.id === payMatch[1]);
        if (!fiado) {
          return Response.json(
            { message: 'Fiado não encontrado.' },
            { status: 404 },
          );
        }
        Object.assign(fiado, {
          status: 'paid',
          paidAt: '2026-11-18T13:00:00.000Z',
          dueToday: false,
          overdue: false,
        });
        return Response.json(fiado);
      }

      if (method === 'POST') {
        const body = JSON.parse(String(init?.body)) as NewFiado;
        posted.push(body);
        const created = makeFiado({ ...body, id: `novo-${nextId++}` });
        fiados.push(created);
        return Response.json(created, { status: 201 });
      }

      const filter = url.searchParams.get('filter');
      const list = fiados
        .filter((fiado) =>
          filter === 'pending' ? fiado.status === 'pending' : true,
        )
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      return Response.json(list);
    });

  return { fiados, posted, fetchSpy };
}
