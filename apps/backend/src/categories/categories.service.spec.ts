import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CategoriesService } from './categories.service.js';
import { DEFAULT_CATEGORIES } from './default-categories.constant.js';
import { Product } from '../products/entities/product.entity.js';
import { Category } from './entities/category.entity.js';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let productsRepository: { countBy: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    repository = {
      create: vi.fn((data) => data),
      save: vi.fn(async (data) =>
        Array.isArray(data)
          ? data.map((item, index) => ({ id: `generated-${index}`, ...item }))
          : { id: 'generated-id', ...data },
      ),
      find: vi.fn(async () => []),
      count: vi.fn(async () => 0),
      findOneBy: vi.fn(async () => null),
      delete: vi.fn(async () => ({ affected: 1 })),
    };
    productsRepository = { countBy: vi.fn(async () => 0) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: getRepositoryToken(Category), useValue: repository },
        {
          provide: getRepositoryToken(Product),
          useValue: productsRepository,
        },
      ],
    }).compile();

    service = moduleRef.get(CategoriesService);
  });

  describe('onModuleInit', () => {
    it('semeia as categorias padrão quando a tabela está vazia', async () => {
      await service.onModuleInit();

      expect(repository.save).toHaveBeenCalledOnce();
      const [saved] = repository.save.mock.calls[0];
      expect(saved).toHaveLength(DEFAULT_CATEGORIES.length);
      expect(saved.map((category: Category) => category.name)).toEqual([
        ...DEFAULT_CATEGORIES,
      ]);
    });

    it('não semeia quando já existem categorias', async () => {
      repository.count.mockResolvedValueOnce(1);

      await service.onModuleInit();

      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('retorna as categorias cadastradas', async () => {
      const categories = [{ id: '1', name: 'Bebidas' }];
      repository.find.mockResolvedValueOnce(categories);

      const result = await service.findAll();

      expect(result).toBe(categories);
    });
  });

  describe('create', () => {
    it('cria a categoria com o nome limpo', async () => {
      repository.find.mockResolvedValueOnce([]);

      const result = await service.create('  Moda   Praia  ');

      expect(repository.save).toHaveBeenCalledWith({ name: 'Moda Praia' });
      expect(result).toMatchObject({ name: 'Moda Praia' });
    });

    it('rejeita quando já existe categoria com grafia equivalente', async () => {
      repository.find.mockResolvedValueOnce([{ id: '1', name: 'Tênis' }]);

      await expect(service.create('tenis')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('rejeita em corrida quando o save falha por nome duplicado', async () => {
      repository.find.mockResolvedValueOnce([]);
      repository.save.mockRejectedValueOnce(new Error('duplicate key'));

      await expect(service.create('Bebidas')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('exclui a categoria que nenhum produto usa', async () => {
      repository.findOneBy.mockResolvedValueOnce({ id: '1', name: 'Bebidas' });

      await service.remove('1');

      expect(productsRepository.countBy).toHaveBeenCalledWith({
        category: 'Bebidas',
      });
      expect(repository.delete).toHaveBeenCalledWith('1');
    });

    it('recusa a exclusão quando algum produto usa a categoria', async () => {
      repository.findOneBy.mockResolvedValueOnce({ id: '1', name: 'Bebidas' });
      productsRepository.countBy.mockResolvedValueOnce(3);

      await expect(service.remove('1')).rejects.toThrow(
        'Não é possível excluir "Bebidas": 3 produtos usam essa categoria.',
      );
      expect(repository.delete).not.toHaveBeenCalled();
    });

    it('usa o singular quando só um produto usa a categoria', async () => {
      repository.findOneBy.mockResolvedValueOnce({ id: '1', name: 'Bebidas' });
      productsRepository.countBy.mockResolvedValueOnce(1);

      const error = await service.remove('1').catch((err: unknown) => err);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toContain(
        '1 produto usa essa categoria',
      );
    });

    it('lança NotFound quando a categoria não existe', async () => {
      await expect(service.remove('1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.delete).not.toHaveBeenCalled();
    });
  });

  describe('resolveName', () => {
    it('devolve o nome canônico para uma grafia equivalente', async () => {
      repository.find.mockResolvedValueOnce([{ id: '1', name: 'Bebidas' }]);

      await expect(service.resolveName('  bebidas  ')).resolves.toBe('Bebidas');
    });

    it('devolve undefined quando a categoria não existe', async () => {
      repository.find.mockResolvedValueOnce([{ id: '1', name: 'Bebidas' }]);

      await expect(
        service.resolveName('Categoria Inexistente'),
      ).resolves.toBeUndefined();
    });
  });
});
