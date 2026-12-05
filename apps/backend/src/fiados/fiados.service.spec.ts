import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { LessThan } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Fiado } from './entities/fiado.entity.js';
import { FiadosService } from './fiados.service.js';

const FIADO_ID = '11111111-1111-4111-8111-111111111111';

function fiado(overrides: Partial<Fiado> = {}): Fiado {
  return Object.assign(new Fiado(), {
    id: FIADO_ID,
    customerName: 'Dona Maria',
    amount: 4590,
    dueDate: '2026-11-18',
    note: null,
    status: 'pending',
    paidAt: null,
    createdAt: new Date('2026-11-10T12:00:00Z'),
    ...overrides,
  });
}

describe('FiadosService', () => {
  let service: FiadosService;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    // 18/11/2026 às 10h em São Paulo (13h UTC).
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-18T13:00:00Z'));

    repository = {
      create: vi.fn((data) => Object.assign(new Fiado(), data)),
      save: vi.fn(async (data) => ({
        id: FIADO_ID,
        createdAt: new Date(),
        ...data,
      })),
      find: vi.fn(async () => []),
      findOneBy: vi.fn(async () => null),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        FiadosService,
        { provide: getRepositoryToken(Fiado), useValue: repository },
      ],
    }).compile();

    service = moduleRef.get(FiadosService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('create', () => {
    it('anota o fiado como pendente', async () => {
      const result = await service.create({
        customerName: 'Dona Maria',
        amount: 4590,
        dueDate: '2026-11-25',
        note: 'Pão e leite',
      });

      expect(repository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          customerName: 'Dona Maria',
          amount: 4590,
          dueDate: '2026-11-25',
          note: 'Pão e leite',
          status: 'pending',
          paidAt: null,
        }),
      );
      expect(result).toMatchObject({
        status: 'pending',
        dueToday: false,
        overdue: false,
      });
    });

    it('grava a observação vazia como null', async () => {
      await service.create({
        customerName: 'Seu João',
        amount: 1000,
        dueDate: '2026-11-25',
        note: '',
      });

      expect(repository.save).toHaveBeenCalledWith(
        expect.objectContaining({ note: null }),
      );
    });

    it('com data passada, o fiado já volta atrasado', async () => {
      const result = await service.create({
        customerName: 'Seu João',
        amount: 1000,
        dueDate: '2026-11-17',
      });

      expect(result).toMatchObject({ overdue: true, dueToday: false });
    });
  });

  describe('findAll', () => {
    it('ordena pela data prevista e, no mesmo dia, pelo mais antigo', async () => {
      await service.findAll();

      expect(repository.find).toHaveBeenCalledWith({
        where: {},
        order: { dueDate: 'ASC', createdAt: 'ASC' },
      });
    });

    it('"pending" traz só os não pagos', async () => {
      await service.findAll('pending');

      expect(repository.find.mock.calls[0][0].where).toEqual({
        status: 'pending',
      });
    });

    it('"dueToday" usa o dia da loja, não o do servidor', async () => {
      // 23h em São Paulo do dia 18 já é dia 19 em UTC.
      vi.setSystemTime(new Date('2026-11-19T02:00:00Z'));

      await service.findAll('dueToday');

      expect(repository.find.mock.calls[0][0].where).toEqual({
        status: 'pending',
        dueDate: '2026-11-18',
      });
    });

    it('"overdue" traz os pendentes com data antes de hoje', async () => {
      await service.findAll('overdue');

      expect(repository.find.mock.calls[0][0].where).toEqual({
        status: 'pending',
        dueDate: LessThan('2026-11-18'),
      });
    });

    it('"paid" traz só os pagos', async () => {
      await service.findAll('paid');

      expect(repository.find.mock.calls[0][0].where).toEqual({
        status: 'paid',
      });
    });

    it('marca quem vence hoje e quem está atrasado', async () => {
      repository.find.mockResolvedValueOnce([
        fiado({ id: 'a', dueDate: '2026-11-17' }),
        fiado({ id: 'b', dueDate: '2026-11-18' }),
        fiado({ id: 'c', dueDate: '2026-11-19' }),
        fiado({
          id: 'd',
          dueDate: '2026-11-17',
          status: 'paid',
          paidAt: new Date(),
        }),
      ]);

      const result = await service.findAll();

      expect(
        result.map(({ id, dueToday, overdue }) => ({ id, dueToday, overdue })),
      ).toEqual([
        { id: 'a', dueToday: false, overdue: true },
        { id: 'b', dueToday: true, overdue: false },
        { id: 'c', dueToday: false, overdue: false },
        // Pago não atrasa.
        { id: 'd', dueToday: false, overdue: false },
      ]);
    });
  });

  describe('markAsPaid', () => {
    it('marca como pago com a data do pagamento', async () => {
      repository.findOneBy.mockResolvedValueOnce(fiado());

      const result = await service.markAsPaid(FIADO_ID);

      expect(repository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'paid',
          paidAt: new Date('2026-11-18T13:00:00Z'),
        }),
      );
      expect(result).toMatchObject({ status: 'paid', dueToday: false });
    });

    it('pagar de novo não troca a data do pagamento', async () => {
      const paidAt = new Date('2026-11-01T12:00:00Z');
      repository.findOneBy.mockResolvedValueOnce(
        fiado({ status: 'paid', paidAt }),
      );

      const result = await service.markAsPaid(FIADO_ID);

      expect(repository.save).not.toHaveBeenCalled();
      expect(result.paidAt).toBe(paidAt);
    });

    it('recusa id inexistente com 404', async () => {
      await expect(service.markAsPaid(FIADO_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });
  });
});
