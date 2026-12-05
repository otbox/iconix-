import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Product } from '../products/entities/product.entity.js';
import { Category } from './entities/category.entity.js';
import { Subcategory } from './entities/subcategory.entity.js';
import { SubcategoriesService } from './subcategories.service.js';

describe('SubcategoriesService', () => {
  let service: SubcategoriesService;
  let subcategories: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    findBy: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let categories: { findOneBy: ReturnType<typeof vi.fn> };
  let products: { countBy: ReturnType<typeof vi.fn> };

  const cabos = { id: 'cat-cabos', name: 'Cabos', position: 0 };

  beforeEach(async () => {
    subcategories = {
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => ({ id: 'generated-id', ...data })),
      findBy: vi.fn(async () => []),
      findOneBy: vi.fn(async () => null),
      findOne: vi.fn(async () => null),
      delete: vi.fn(async () => ({ affected: 1 })),
    };
    categories = { findOneBy: vi.fn(async () => cabos) };
    products = { countBy: vi.fn(async () => 0) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SubcategoriesService,
        { provide: getRepositoryToken(Subcategory), useValue: subcategories },
        { provide: getRepositoryToken(Category), useValue: categories },
        { provide: getRepositoryToken(Product), useValue: products },
      ],
    }).compile();

    service = moduleRef.get(SubcategoriesService);
  });

  describe('create', () => {
    it('cria a subcategoria dentro da categoria, com o nome limpo', async () => {
      const result = await service.create('cat-cabos', '  Type-C  ');

      expect(subcategories.save).toHaveBeenCalledWith({
        name: 'Type-C',
        categoryId: 'cat-cabos',
      });
      expect(result).toMatchObject({ name: 'Type-C', categoryId: 'cat-cabos' });
    });

    it('aceita o mesmo nome em outra categoria', async () => {
      // Só as irmãs da mesma categoria contam: a busca filtra pela categoria.
      await service.create('cat-cabos', 'Samsung');

      expect(subcategories.findBy).toHaveBeenCalledWith({
        categoryId: 'cat-cabos',
      });
      expect(subcategories.save).toHaveBeenCalledOnce();
    });

    it('recusa (409) nome repetido na mesma categoria, com outra grafia', async () => {
      subcategories.findBy.mockResolvedValueOnce([
        { id: 's1', name: 'iPhone', categoryId: 'cat-cabos' },
      ]);

      await expect(service.create('cat-cabos', 'IPHONE')).rejects.toThrow(
        ConflictException,
      );
      expect(subcategories.save).not.toHaveBeenCalled();
    });

    it('trata a corrida do índice único como nome repetido (409)', async () => {
      subcategories.save.mockRejectedValueOnce(new Error('duplicate key'));

      await expect(service.create('cat-cabos', 'Xiaomi')).rejects.toThrow(
        ConflictException,
      );
    });

    it('lança 404 quando a categoria não existe', async () => {
      categories.findOneBy.mockResolvedValueOnce(null);

      await expect(service.create('missing', 'Xiaomi')).rejects.toThrow(
        NotFoundException,
      );
      expect(subcategories.save).not.toHaveBeenCalled();
    });
  });

  describe('rename', () => {
    it('renomeia sem acusar conflito com o próprio nome', async () => {
      const typeC = { id: 's1', name: 'Type C', categoryId: 'cat-cabos' };
      subcategories.findOneBy.mockResolvedValueOnce({ ...typeC });
      subcategories.findBy.mockResolvedValueOnce([typeC]);

      const result = await service.rename('cat-cabos', 's1', 'type c');

      expect(result).toMatchObject({ id: 's1', name: 'type c' });
    });

    it('recusa (409) o nome de outra subcategoria da mesma categoria', async () => {
      subcategories.findOneBy.mockResolvedValueOnce({
        id: 's1',
        name: 'Type C',
        categoryId: 'cat-cabos',
      });
      subcategories.findBy.mockResolvedValueOnce([
        { id: 's1', name: 'Type C', categoryId: 'cat-cabos' },
        { id: 's2', name: 'Samsung', categoryId: 'cat-cabos' },
      ]);

      await expect(
        service.rename('cat-cabos', 's1', 'samsung'),
      ).rejects.toThrow(ConflictException);
    });

    it('lança 404 para subcategoria de outra categoria', async () => {
      await expect(
        service.rename('cat-cabos', 'de-outra', 'Nome'),
      ).rejects.toThrow(NotFoundException);
      expect(subcategories.findOneBy).toHaveBeenCalledWith({
        id: 'de-outra',
        categoryId: 'cat-cabos',
      });
    });
  });

  describe('remove', () => {
    it('exclui a subcategoria que nenhum produto usa', async () => {
      subcategories.findOneBy.mockResolvedValueOnce({
        id: 's1',
        name: 'Xiaomi',
        categoryId: 'cat-cabos',
      });

      await service.remove('cat-cabos', 's1');

      expect(products.countBy).toHaveBeenCalledWith({ subcategoryId: 's1' });
      expect(subcategories.delete).toHaveBeenCalledWith('s1');
    });

    it('recusa (409) quando algum produto usa a subcategoria', async () => {
      subcategories.findOneBy.mockResolvedValueOnce({
        id: 's1',
        name: 'Xiaomi',
        categoryId: 'cat-cabos',
      });
      products.countBy.mockResolvedValueOnce(2);

      await expect(service.remove('cat-cabos', 's1')).rejects.toThrow(
        'Não é possível excluir "Xiaomi": 2 produtos usam essa subcategoria.',
      );
      expect(subcategories.delete).not.toHaveBeenCalled();
    });
  });

  describe('resolveForCategory', () => {
    it('devolve a subcategoria quando ela é da categoria do produto', async () => {
      const typeC = { id: 's1', name: 'Type-C', category: cabos };
      subcategories.findOne.mockResolvedValueOnce(typeC);

      await expect(service.resolveForCategory('s1', 'Cabos')).resolves.toBe(
        typeC,
      );
    });

    it('recusa (400) subcategoria de outra categoria', async () => {
      subcategories.findOne.mockResolvedValueOnce({
        id: 's1',
        name: 'Type-C',
        category: cabos,
      });

      await expect(
        service.resolveForCategory('s1', 'Bebidas'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa (400) subcategoria que não existe', async () => {
      await expect(
        service.resolveForCategory('missing', 'Cabos'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
