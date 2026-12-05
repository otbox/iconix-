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
    function category(name: string, position: number | null) {
      return { id: `id-${name}`, name, position };
    }

    function names(categories: Category[]): string[] {
      return categories.map(({ name }) => name);
    }

    it('retorna as categorias cadastradas', async () => {
      const categories = [category('Bebidas', null)];
      repository.find.mockResolvedValueOnce(categories);

      const result = await service.findAll();

      expect(repository.find).toHaveBeenCalledWith({
        relations: { subcategories: true },
      });
      expect(result).toEqual([{ ...categories[0], subcategories: [] }]);
    });

    it('devolve as subcategorias de cada categoria em ordem alfabética', async () => {
      repository.find.mockResolvedValueOnce([
        {
          ...category('Cabos', 0),
          subcategories: [
            { id: 's1', name: 'Xiaomi' },
            { id: 's2', name: 'iPhone' },
            { id: 's3', name: 'Type-C' },
          ],
        },
      ]);

      const [cabos] = await service.findAll();

      expect(cabos.subcategories?.map(({ name }) => name)).toEqual([
        'iPhone',
        'Type-C',
        'Xiaomi',
      ]);
    });

    it('ordena pela posição, da menor para a maior', async () => {
      repository.find.mockResolvedValueOnce([
        category('Relógios', 2),
        category('Roupas', 0),
        category('Eletrônicos', 1),
      ]);

      expect(names(await service.findAll())).toEqual([
        'Roupas',
        'Eletrônicos',
        'Relógios',
      ]);
    });

    it('põe as categorias sem posição no fim, em ordem alfabética', async () => {
      repository.find.mockResolvedValueOnce([
        category('Vestuário', null),
        category('Bebidas', null),
        category('Eletrônicos', 5),
        category('Áudio', null),
      ]);

      // "Áudio" antes de "Bebidas": o alfabético ignora o acento.
      expect(names(await service.findAll())).toEqual([
        'Eletrônicos',
        'Áudio',
        'Bebidas',
        'Vestuário',
      ]);
    });

    it('desempata posições iguais pelo nome', async () => {
      repository.find.mockResolvedValueOnce([
        category('Roupas', 0),
        category('Bijuterias', 0),
      ]);

      expect(names(await service.findAll())).toEqual(['Bijuterias', 'Roupas']);
    });

    it('não altera a lista que veio do repositório', async () => {
      const categories = [category('B', 1), category('A', 0)];
      repository.find.mockResolvedValueOnce(categories);

      await service.findAll();

      expect(names(categories as Category[])).toEqual(['B', 'A']);
    });
  });

  describe('updatePosition', () => {
    it('grava a nova posição da categoria', async () => {
      repository.findOneBy.mockResolvedValueOnce({
        id: 'cat-1',
        name: 'Roupas',
        position: null,
      });

      const result = await service.updatePosition('cat-1', 3);

      expect(repository.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'cat-1', position: 3 }),
      );
      expect(result).toMatchObject({ id: 'cat-1', position: 3 });
    });

    it('aceita null para tirar a posição', async () => {
      repository.findOneBy.mockResolvedValueOnce({
        id: 'cat-1',
        name: 'Roupas',
        position: 2,
      });

      const result = await service.updatePosition('cat-1', null);

      expect(result).toMatchObject({ position: null });
    });

    it('lança 404 quando a categoria não existe, sem gravar nada', async () => {
      repository.findOneBy.mockResolvedValueOnce(null);

      await expect(service.updatePosition('missing', 1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.save).not.toHaveBeenCalled();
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
