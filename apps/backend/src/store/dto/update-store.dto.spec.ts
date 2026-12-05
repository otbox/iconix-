import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { UpdateStoreDto } from './update-store.dto.js';

async function errorsFor(body: object) {
  return validate(plainToInstance(UpdateStoreDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
}

describe('UpdateStoreDto', () => {
  it('aceita o corpo vazio (nada muda)', async () => {
    expect(await errorsFor({})).toHaveLength(0);
  });

  it('aceita textos e null para esconder o bloco', async () => {
    expect(
      await errorsFor({
        pickupAddress: 'Rua A, 1 - Centro, Cajamar - SP',
        warrantyTitle: null,
        newArrivalsNotice: 'Novidades toda segunda!',
      }),
    ).toHaveLength(0);
  });

  it('aceita o horário de segunda a sábado', async () => {
    expect(
      await errorsFor({
        openingHours: [1, 2, 3, 4, 5, 6].map((weekday) => ({
          weekday,
          opensAt: '09:00',
          closesAt: '18:00',
        })),
      }),
    ).toHaveLength(0);
  });

  it('tira os espaços das pontas do texto', () => {
    const dto = plainToInstance(UpdateStoreDto, {
      stockLocation: '  Estoque Central  ',
    });
    expect(dto.stockLocation).toBe('Estoque Central');
  });

  it.each([
    ['texto vazio', { stockLocation: '   ' }],
    ['texto longo demais', { warrantyTitle: 'x'.repeat(101) }],
    ['texto que não é string', { pickupAddress: 42 }],
    ['campo desconhecido', { whatsappNumber: '5511999999999' }],
    [
      'horário fora do formato',
      { openingHours: [{ weekday: 1, opensAt: '9h', closesAt: '18:00' }] },
    ],
    [
      'hora inexistente',
      { openingHours: [{ weekday: 1, opensAt: '09:00', closesAt: '24:00' }] },
    ],
    [
      'dia fora de 0 a 6',
      { openingHours: [{ weekday: 7, opensAt: '09:00', closesAt: '18:00' }] },
    ],
    ['horário que não é lista', { openingHours: 'seg a sáb' }],
  ])('recusa %s', async (_, body) => {
    expect(await errorsFor(body)).not.toHaveLength(0);
  });
});
