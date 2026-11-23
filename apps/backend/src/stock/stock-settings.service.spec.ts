import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Product } from '../products/entities/product.entity.js';
import { StockSettings } from './entities/stock-settings.entity.js';
import { StockSettingsService } from './stock-settings.service.js';

describe('StockSettingsService', () => {
  let service: StockSettingsService;
  let stored: { id: number; defaultMinStock: number } | null;
  let manager: {
    query: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  let repository: {
    findOneBy: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    stored = null;
    // O INSERT ... ON CONFLICT DO NOTHING RETURNING id: devolve a linha só
    // quando ela não existia.
    manager = {
      query: vi.fn(async (_sql, [id, defaultMinStock]) => {
        if (stored) return [];
        stored = { id, defaultMinStock };
        return [{ id }];
      }),
      update: vi.fn(async () => ({ affected: 0 })),
    };
    repository = {
      findOneBy: vi.fn(async () => stored),
      upsert: vi.fn(async (values) => {
        stored = values;
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        StockSettingsService,
        {
          provide: DataSource,
          useValue: { transaction: vi.fn(async (work) => work(manager)) },
        },
        { provide: getRepositoryToken(StockSettings), useValue: repository },
      ],
    }).compile();
    service = moduleRef.get(StockSettingsService);
  });

  it('o mínimo padrão da loja começa em 3', async () => {
    await service.ensureSettings();

    expect(stored).toEqual({ id: 1, defaultMinStock: 3 });
    expect(await service.getDefaultMinStock()).toBe(3);
  });

  it('sem a configuração gravada, o mínimo padrão é 3', async () => {
    expect(await service.get()).toEqual({ defaultMinStock: 3 });
  });

  it('na criação, os produtos com mínimo 0 passam a usar o da loja', async () => {
    await service.ensureSettings();

    expect(manager.update).toHaveBeenCalledWith(
      Product,
      { minStock: 0 },
      { minStock: null },
    );
  });

  it('com a configuração já criada, não mexe nos produtos nem no mínimo', async () => {
    stored = { id: 1, defaultMinStock: 5 };

    await service.ensureSettings();

    expect(manager.update).not.toHaveBeenCalled();
    expect(await service.getDefaultMinStock()).toBe(5);
  });

  it('grava o mínimo padrão alterado', async () => {
    const result = await service.update(2);

    expect(result).toEqual({ defaultMinStock: 2 });
    expect(repository.upsert).toHaveBeenCalledWith(
      { id: 1, defaultMinStock: 2 },
      ['id'],
    );
    expect(await service.getDefaultMinStock()).toBe(2);
  });
});
