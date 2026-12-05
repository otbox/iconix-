import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogSearchesService } from './catalog-searches.service.js';
import { CatalogSearch } from './entities/catalog-search.entity.js';
import { Product } from './entities/product.entity.js';

describe('CatalogSearchesService', () => {
  let service: CatalogSearchesService;
  let rawCounts: { term: string; count: string }[];
  let queryBuilder: {
    select: ReturnType<typeof vi.fn>;
    addSelect: ReturnType<typeof vi.fn>;
    where: ReturnType<typeof vi.fn>;
    groupBy: ReturnType<typeof vi.fn>;
    getRawMany: ReturnType<typeof vi.fn>;
  };
  let searchesRepository: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
  };
  let productsRepository: { find: ReturnType<typeof vi.fn> };

  function product(name: string, createdAt: string): Product {
    return {
      id: `id-${name}`,
      name,
      createdAt: new Date(createdAt),
    } as Product;
  }

  beforeEach(async () => {
    rawCounts = [];
    queryBuilder = {
      select: vi.fn(() => queryBuilder),
      addSelect: vi.fn(() => queryBuilder),
      where: vi.fn(() => queryBuilder),
      groupBy: vi.fn(() => queryBuilder),
      getRawMany: vi.fn(async () => rawCounts),
    };
    searchesRepository = {
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => ({ id: 'search-id', ...data })),
      createQueryBuilder: vi.fn(() => queryBuilder),
    };
    productsRepository = { find: vi.fn(async () => []) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        CatalogSearchesService,
        {
          provide: getRepositoryToken(CatalogSearch),
          useValue: searchesRepository,
        },
        { provide: getRepositoryToken(Product), useValue: productsRepository },
      ],
    }).compile();

    service = moduleRef.get(CatalogSearchesService);
  });

  describe('record', () => {
    it('grava o termo normalizado', async () => {
      await service.record('  Relógio   DIGITAL ');

      expect(searchesRepository.save).toHaveBeenCalledWith({
        term: 'relogio digital',
      });
    });

    it('grava só o termo, sem nenhum dado do cliente', async () => {
      await service.record('som');

      const [saved] = searchesRepository.save.mock.calls[0];
      expect(Object.keys(saved)).toEqual(['term']);
    });

    it('recusa um termo só de espaços sem gravar nada', async () => {
      await expect(service.record('   ')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(searchesRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findMostSearched', () => {
    const watch = product('Relógio Digital', '2026-01-01');
    const speaker = product('Caixinha de Som BT', '2026-01-02');
    const coat = product('Casaco de Lã', '2026-01-03');

    it('ordena os produtos ativos pelas buscas da semana', async () => {
      productsRepository.find.mockResolvedValueOnce([watch, speaker, coat]);
      rawCounts = [
        { term: 'relogio', count: '3' },
        { term: 'som', count: '1' },
      ];

      const result = await service.findMostSearched(2);

      expect(result).toEqual([watch, speaker]);
      expect(productsRepository.find).toHaveBeenCalledWith({
        where: { isActiveInCatalog: true },
        // "Mais buscados" mostra as fotos adicionais, como a lista do catálogo.
        relations: { extraImages: true },
      });
    });

    it('conta só as buscas dos últimos 7 dias', async () => {
      const now = new Date('2026-11-16T12:00:00Z');

      await service.findMostSearched(2, now);

      const [where] = queryBuilder.where.mock.calls[0];
      expect(where.searchedAt.value).toEqual(new Date('2026-11-09T12:00:00Z'));
    });

    it('sem buscas, devolve os ativos mais recentes até o limite', async () => {
      productsRepository.find.mockResolvedValueOnce([watch, speaker, coat]);

      expect(await service.findMostSearched(2)).toEqual([coat, speaker]);
    });

    it('devolve lista vazia quando não há produto ativo', async () => {
      rawCounts = [{ term: 'som', count: '4' }];

      expect(await service.findMostSearched(4)).toEqual([]);
    });
  });
});
