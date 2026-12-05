import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STORE_SETTINGS } from './default-store-settings.constant.js';
import {
  STORE_SETTINGS_ID,
  StoreSettings,
} from './entities/store-settings.entity.js';
import { StoreService } from './store.service.js';

// Quarta-feira, 18/11/2026, no horário de São Paulo (UTC-3).
const WEDNESDAY_10H = new Date('2026-11-18T10:00:00-03:00');
const WEDNESDAY_18H30 = new Date('2026-11-18T18:30:00-03:00');
const SUNDAY_11H = new Date('2026-11-22T11:00:00-03:00');
const UPDATED_AT = new Date('2026-11-01T12:00:00Z');

function storedSettings(changes: Partial<StoreSettings> = {}): StoreSettings {
  return {
    id: STORE_SETTINGS_ID,
    ...DEFAULT_STORE_SETTINGS,
    updatedAt: UPDATED_AT,
    ...changes,
  };
}

describe('StoreService', () => {
  let service: StoreService;
  let repository: {
    findOneBy: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    repository = {
      findOneBy: vi.fn(async () => storedSettings()),
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => ({ updatedAt: UPDATED_AT, ...data })),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        StoreService,
        { provide: getRepositoryToken(StoreSettings), useValue: repository },
      ],
    }).compile();

    service = moduleRef.get(StoreService);
  });

  describe('onModuleInit', () => {
    it('cria a loja com os textos iniciais quando a tabela está vazia', async () => {
      repository.findOneBy.mockResolvedValueOnce(null);

      await service.onModuleInit();

      expect(repository.save).toHaveBeenCalledWith({
        id: STORE_SETTINGS_ID,
        ...DEFAULT_STORE_SETTINGS,
      });
    });

    it('não mexe na loja que já existe', async () => {
      await service.onModuleInit();

      expect(repository.save).not.toHaveBeenCalled();
    });

    it('usa a linha que outra instância criou ao mesmo tempo', async () => {
      repository.findOneBy
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(storedSettings());
      repository.save.mockRejectedValueOnce(new Error('duplicate key'));

      await expect(service.getStore(WEDNESDAY_10H)).resolves.toMatchObject({
        stockLocation: 'Estoque Central',
      });
    });
  });

  describe('getStore', () => {
    it('em expediente: aberta, com a abertura e o fechamento de hoje', async () => {
      const store = await service.getStore(WEDNESDAY_10H);

      expect(store).toMatchObject({
        isOpen: true,
        todayOpensAt: '09:00',
        todayClosesAt: '18:00',
        pickupAddress: DEFAULT_STORE_SETTINGS.pickupAddress,
        warrantyTitle: 'Garantia Loja ES',
        newArrivalsNotice: 'Chegam novidades todas as sextas na loja!',
        updatedAt: UPDATED_AT,
      });
      expect(store.openingHours).toHaveLength(6);
    });

    it('fora do expediente: fechada, mas com o horário de hoje', async () => {
      expect(await service.getStore(WEDNESDAY_18H30)).toMatchObject({
        isOpen: false,
        todayOpensAt: '09:00',
        todayClosesAt: '18:00',
      });
    });

    it('dia sem atendimento: fechada e sem horário de hoje', async () => {
      expect(await service.getStore(SUNDAY_11H)).toMatchObject({
        isOpen: false,
        todayOpensAt: null,
        todayClosesAt: null,
      });
    });

    it('não devolve texto da área de entrega nem de "Grande Vitória"', async () => {
      const store = await service.getStore(WEDNESDAY_10H);

      expect(JSON.stringify(store)).not.toMatch(/Vitória|Vila Velha/);
      expect(store).not.toHaveProperty('deliveryArea');
    });
  });

  describe('update', () => {
    it('muda só os campos enviados e devolve o novo valor', async () => {
      const store = await service.update(
        { stockLocation: 'Depósito dos fundos' },
        WEDNESDAY_10H,
      );

      expect(repository.save).toHaveBeenCalledWith(
        storedSettings({ stockLocation: 'Depósito dos fundos' }),
      );
      expect(store).toMatchObject({
        stockLocation: 'Depósito dos fundos',
        warrantyTitle: 'Garantia Loja ES',
      });
    });

    it('null esconde o bloco', async () => {
      const store = await service.update(
        { warrantyTitle: null },
        WEDNESDAY_10H,
      );

      expect(store.warrantyTitle).toBeNull();
    });

    it('troca o horário e recalcula "aberta agora" com ele', async () => {
      const store = await service.update(
        {
          openingHours: [
            { weekday: 3, opensAt: '12:00', closesAt: '20:00' },
            { weekday: 0, opensAt: '09:00', closesAt: '13:00' },
          ],
        },
        WEDNESDAY_18H30,
      );

      expect(store).toMatchObject({
        isOpen: true,
        todayClosesAt: '20:00',
      });
      // Guardado de domingo a sábado.
      expect(store.openingHours.map(({ weekday }) => weekday)).toEqual([0, 3]);
    });

    it('recusa fechamento antes da abertura sem gravar (400)', async () => {
      await expect(
        service.update({
          openingHours: [{ weekday: 1, opensAt: '18:00', closesAt: '09:00' }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('recusa o mesmo dia duas vezes sem gravar (400)', async () => {
      await expect(
        service.update({
          openingHours: [
            { weekday: 2, opensAt: '09:00', closesAt: '12:00' },
            { weekday: 2, opensAt: '13:00', closesAt: '18:00' },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(repository.save).not.toHaveBeenCalled();
    });
  });
});
