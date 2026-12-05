import { describe, expect, it, vi } from 'vitest';
import { BACKEND_BASE_PATH } from './backendApi.js';
import { createFiado, fetchFiados, markFiadoAsPaid } from './fiadoApi.js';

describe('fiados', () => {
  it('lista com o filtro na query', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json([]));

    await fetchFiados('pending');

    expect(fetchSpy.mock.calls[0][0]).toBe(
      `${BACKEND_BASE_PATH}/api/v1/fiados?filter=pending`,
    );
  });

  it('cria pelo POST em JSON', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ id: '1' }, { status: 201 }));
    const body = {
      customerName: 'Dona Maria',
      amount: 4590,
      dueDate: '2026-11-25',
      note: null,
    };

    await createFiado(body);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${BACKEND_BASE_PATH}/api/v1/fiados`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual(body);
  });

  it('marca como pago pelo PATCH em /:id/pago', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ id: 'abc', status: 'paid' }));

    await markFiadoAsPaid('abc');

    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${BACKEND_BASE_PATH}/api/v1/fiados/abc/pago`);
    expect(init?.method).toBe('PATCH');
  });

  it('repassa a recusa do backend com a mensagem dele', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json(
        { message: ['O valor deve ser maior que zero.'] },
        { status: 400 },
      ),
    );

    await expect(
      createFiado({
        customerName: 'X',
        amount: 0,
        dueDate: '2026-11-25',
        note: null,
      }),
    ).rejects.toMatchObject({
      status: 400,
      message: 'O valor deve ser maior que zero.',
    });
  });
});
